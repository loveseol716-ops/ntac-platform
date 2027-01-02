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
      let retries = 0, recovered = 0, seen = false;
      async function listen() {
        if (!active()) return;
        let measurement, timer, disposed = false;
        const current = () => active() && !disposed;
        function cleanup() {
          disposed = true;
          clearTimeout(timer);
          measurement?.removeEventListener("characteristicvaluechanged", receive);
          device.removeEventListener("gattserverdisconnected", retry);
          if (device.gatt.connected) device.gatt.disconnect();
        }
        function retry() {
          if (!current()) return;
          cleanup();
          retries++;
          publish(id, { pending: true, retries, recovered, sample: null });
          const wait = setTimeout(listen, Math.min(10000, 1000 * 2 ** Math.min(4, retries - 1)));
          entry.cleanup = () => clearTimeout(wait);
        }
        function receive(event) {
          if (!current()) return;
          const bpm = readHeartRate(event.target.value);
          if (bpm != null) {
            clearTimeout(timer);
            timer = setTimeout(retry, 12000);
            if (seen && retries) recovered++;
            seen = true;
            retries = 0;
          }
          publish(id, { connected: true, pending: false, retries, recovered,
            sample: bpm == null ? null : { bpm, received: Date.now() } });
        }
        entry.cleanup = cleanup;
        device.addEventListener("gattserverdisconnected", retry);
        try {
          const server = await device.gatt.connect();
          if (!current()) {
            if (![...slots.values()].some(other => other.device?.id === device.id)) server.disconnect();
            return;
          }
          const service = await server.getPrimaryService("heart_rate");
          if (!current()) return;
          measurement = await service.getCharacteristic("heart_rate_measurement");
          if (!current()) return;
          measurement.addEventListener("characteristicvaluechanged", receive);
          await measurement.startNotifications();
          if (current() && timer === undefined) {
            timer = setTimeout(retry, 12000);
            publish(id, { pending: false, connected: true, retries, recovered });
          }
        } catch (error) {
          if (!current()) return;
          if (["NotAllowedError","SecurityError","NotSupportedError"].includes(error.name)) {
            stop(id, "블루투스 권한과 심박 송출 지원 여부를 확인하세요.");
          } else retry();
        }
      }
      await listen();
    } catch (error) {
      if (active()) stop(id, error.name === "NotFoundError" ? "" : "워치의 심박 송출과 블루투스 권한을 확인해 주세요.");
    }
  }
  return { connect, stop, clear };
}
