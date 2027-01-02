import { readHeartRate } from "./heartRateMeasurement.js";

export const liveBpm = (sample, now) =>
  sample && now >= sample.received && now - sample.received <= 5000 ? sample.bpm : null;

// Only the current connection may publish or disconnect a slot.
export function createReceiver(bluetooth, publish) {
  const slots = new Map();
  function stop(id, error = "") {
    const entry = slots.get(id);
    if (!entry) return;
    slots.delete(id);
    entry.cleanup?.();
    publish(id, { error });
  }
  function clear() {
    for (const id of slots.keys()) stop(id);
  }
  async function connect(id) {
    if (!bluetooth || slots.has(id) || slots.size >= 6) return;
    const entry = {};
    const active = () => slots.get(id) === entry;
    slots.set(id, entry);
    publish(id, { pending: true });
    try {
      const device = await bluetooth.requestDevice({ filters: [{ services: ["heart_rate"] }] });
      if (!active()) return;
      if ([...slots.values()].some(other => other.device?.id === device.id)) {
        stop(id, "이미 연결한 기기입니다.");
        return;
      }
      entry.device = device;
      let measurement;
      const lost = () => { if (active()) stop(id, "연결이 끊겼습니다. 다시 연결해 주세요."); };
      const receive = event => {
        if (!active()) return;
        const bpm = readHeartRate(event.target.value);
        publish(id, { connected: true, sample: bpm == null ? null : { bpm, received: Date.now() } });
      };
      entry.cleanup = () => {
        measurement?.removeEventListener("characteristicvaluechanged", receive);
        device.removeEventListener("gattserverdisconnected", lost);
        if (device.gatt.connected) device.gatt.disconnect();
      };
      device.addEventListener("gattserverdisconnected", lost);
      const server = await device.gatt.connect();
      if (!active()) {
        if (![...slots.values()].some(other => other.device?.id === device.id)) server.disconnect();
        return;
      }
      const service = await server.getPrimaryService("heart_rate");
      if (!active()) return;
      measurement = await service.getCharacteristic("heart_rate_measurement");
      if (!active()) return;
      measurement.addEventListener("characteristicvaluechanged", receive);
      await measurement.startNotifications();
      if (active()) publish(id, { pending: false, connected: true });
    } catch (error) {
      if (active()) stop(id, error.name === "NotFoundError" ? "" : "워치의 심박 송출과 블루투스 권한을 확인해 주세요.");
    }
  }
  return { connect, stop, clear };
}
