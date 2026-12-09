import { readHeartRate, heartRateColor } from "./heart-rate-measurement.js";

const connect = document.querySelector("#connect");
const status = document.querySelector("#status");
const cards = document.querySelector("#cards");
const devices = new Map();

if (!navigator.bluetooth) {
  connect.disabled = true;
  status.textContent = "이 브라우저는 직접 연결을 지원하지 않아요. 안드로이드 Chrome에서 열어 주세요.";
}

connect.addEventListener("click", async () => {
  connect.disabled = true;
  status.textContent = "";
  let device;
  try {
    device = await navigator.bluetooth.requestDevice({ filters: [{ services: ["heart_rate"] }] });
    if (devices.has(device.id)) {
      status.textContent = "이미 연결된 워치예요.";
      return;
    }
    const server = await device.gatt.connect();
    const service = await server.getPrimaryService("heart_rate");
    const measurement = await service.getCharacteristic("heart_rate_measurement");
    const card = document.createElement("article");
    const name = document.createElement("h2");
    const value = document.createElement("strong");
    const label = document.createElement("span");
    const disconnect = document.createElement("button");
    name.textContent = device.name || "심박 센서";
    label.textContent = "BPM";
    disconnect.textContent = "연결 해제";
    card.append(name, value, label, document.createElement("p"), disconnect);

    let expiry;
    function waiting() {
      value.textContent = "—";
      card.style.background = "";
    }
    function onMeasurement(event) {
      const bpm = readHeartRate(event.target.value);
      if (bpm === null) return;
      value.textContent = bpm;
      card.style.background = heartRateColor(bpm);
      clearTimeout(expiry);
      expiry = setTimeout(waiting, 8000);
    }
    function onDisconnect() {
      clearTimeout(expiry);
      measurement.removeEventListener("characteristicvaluechanged", onMeasurement);
      devices.delete(device.id);
      card.remove();
      status.textContent = "워치 연결이 해제됐어요.";
    }

    await measurement.startNotifications();
    if (!device.gatt.connected) throw new Error("워치와 연결이 끊겼어요. 다시 연결해 주세요.");
    device.addEventListener("gattserverdisconnected", onDisconnect, { once: true });
    disconnect.addEventListener("click", () => device.gatt.disconnect());
    devices.set(device.id, device);
    measurement.addEventListener("characteristicvaluechanged", onMeasurement);
    waiting();
    cards.append(card);
    status.textContent = "연결됐어요. 심박 데이터가 들어오면 카드에 표시돼요.";
  } catch (error) {
    if (device && !devices.has(device.id)) device.gatt?.disconnect();
    status.textContent = error.name === "NotFoundError"
      ? "워치가 선택되지 않았어요. 심박 전송 상태를 확인하고 다시 연결해 주세요."
      : error.message;
  } finally {
    connect.disabled = false;
  }
});
