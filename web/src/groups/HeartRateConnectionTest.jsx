import { useEffect, useRef, useState } from "react";
import { readHeartRate } from "./heartRateMeasurement.js";

export default function HeartRateConnectionTest() {
  const connection = useRef(null);
  const [status, setStatus] = useState("idle");
  const [name, setName] = useState("");
  const [sample, setSample] = useState(null);
  const [error, setError] = useState("");
  const [now, setNow] = useState(Date.now);
  const bluetooth = navigator.bluetooth;

  function release() {
    const current = connection.current;
    connection.current = null;
    current?.cleanup?.();
  }

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearInterval(timer);
      release();
    };
  }, []);

  async function connect() {
    if (!bluetooth || connection.current) return;
    const attempt = {};
    connection.current = attempt;
    setStatus("connecting");
    setSample(null);
    setError("");
    try {
      const device = await bluetooth.requestDevice({ filters: [{ services: ["heart_rate"] }] });
      if (connection.current !== attempt) return;
      let measurement;
      function onMeasurement(event) {
        const bpm = readHeartRate(event.target.value);
        setSample(bpm === null ? null : { bpm, received: Date.now() });
      }
      function onDisconnected() {
        release();
        setSample(null);
        setStatus("idle");
        setError("센서 연결이 끊겼어요. 다시 연결해 주세요.");
      }
      attempt.cleanup = () => {
        measurement?.removeEventListener("characteristicvaluechanged", onMeasurement);
        device.removeEventListener("gattserverdisconnected", onDisconnected);
        if (device.gatt.connected) device.gatt.disconnect();
      };
      device.addEventListener("gattserverdisconnected", onDisconnected);
      const server = await device.gatt.connect();
      if (connection.current !== attempt) {
        server.disconnect();
        return;
      }
      const service = await server.getPrimaryService("heart_rate");
      if (connection.current !== attempt) return;
      measurement = await service.getCharacteristic("heart_rate_measurement");
      if (connection.current !== attempt) return;
      measurement.addEventListener("characteristicvaluechanged", onMeasurement);
      await measurement.startNotifications();
      if (connection.current !== attempt) return;
      setName(device.name || "심박 센서");
      setStatus("connected");
    } catch (e) {
      if (connection.current !== attempt) return;
      release();
      setStatus("idle");
      setSample(null);
      setError(e.name === "NotFoundError"
        ? "기기를 선택하지 않았어요. 센서에서 심박 브로드캐스트를 켜고 다시 시도해 주세요."
        : "심박 센서에 연결하지 못했어요. 기기의 심박 브로드캐스트와 블루투스 권한을 확인해 주세요.");
    }
  }

  const fresh = sample && now - sample.received <= 5000;

  return (
    <details className="g-panel">
      <summary>자체 심박 연결 테스트</summary>
      <p className="g-muted">표준 블루투스 심박 센서를 연결해 이 화면에서 실시간 BPM을 확인해요.</p>
      {!bluetooth ? <p>이 브라우저는 블루투스 센서 연결을 지원하지 않아요. Android Chrome에서 열어 주세요.</p> :
        <div className="g-actions">
          <button type="button" disabled={status !== "idle"} onClick={connect}>
            {status === "connecting" ? "연결 중…" : "심박 센서 연결"}
          </button>
          {status !== "idle" && <button type="button" onClick={() => {
            release();
            setStatus("idle");
            setSample(null);
          }}>연결 해제</button>}
        </div>}
      {status === "connected" && <p role="status">
        {name} · {fresh ? <strong>{sample.bpm} BPM</strong> : sample ? "심박 신호 대기 중" : "첫 심박 신호 대기 중"}
      </p>}
      {error && <p className="g-error" role="alert">{error}</p>}
    </details>
  );
}
