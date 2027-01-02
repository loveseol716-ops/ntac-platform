import { useEffect, useRef, useState } from "react";
import { createReceiver, liveBpm } from "./heartRateReceiver.js";
import "./HeartRateConnectionTest.css";

export default function HeartRateConnectionTest() {
  const board = useRef(null);
  const [slots, setSlots] = useState({});
  const [now, setNow] = useState(Date.now);
  const [message, setMessage] = useState("");
  const [receiver] = useState(() => createReceiver(navigator.bluetooth, (id, next) =>
    setSlots(old => ({ ...old, [id]: next.connected ? { ...old[id], ...next } : next }))));
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500);
    window.addEventListener("pagehide", receiver.clear);
    return () => {
      clearInterval(timer);
      window.removeEventListener("pagehide", receiver.clear);
      receiver.clear();
    };
  }, [receiver]);

  return <details className="g-panel" onToggle={e => { if (!e.currentTarget.open) receiver.clear(); }}>
    <summary>워치 심박 테스트 · 최대 6명</summary>
    <p className="g-muted">참여자 동의를 받은 뒤 워치에서 블루투스 심박 송출을 켜고 한 대씩 연결하세요. 이 기기에서만 표시되며 기록은 저장하지 않습니다. 닫으면 모두 해제됩니다.</p>
    {!navigator.bluetooth ? <p>블루투스를 지원하는 PC 또는 Android의 Chrome에서 열어 주세요.</p> : <>
      <p>가민 265에서 UP 길게 → 건강 및 웰니스 → 손목 심박 → 심박수 전송 → START. 처음 한 번 연결한 뒤 전송을 껐다 켜세요. 이 화면을 열어 둔 동안 자동 재연결을 시도합니다.</p>
      <p>TV로 보려면 이 화면을 미러링한 뒤 전체 화면을 누르세요. 기존 TV 링크에는 전송되지 않습니다.</p>
      <div className="g-actions">
        <button type="button" onClick={async () => {
          try { await board.current.requestFullscreen(); }
          catch { setMessage("전체 화면을 열 수 없습니다. 브라우저의 전체 화면 기능을 사용하세요."); }
        }}>전체 화면</button>
        <button type="button" onClick={receiver.clear}>모두 해제</button>
      </div>
      {message && <p role="status">{message}</p>}
      <div ref={board} className="ntac-bpm">
        {[1,2,3,4,5,6].map(id => {
          const slot = slots[id] || {};
          const bpm = liveBpm(slot.sample, now);
          const busy = slot.pending || slot.connected;
          return <div key={id} className="ntac-bpm-card">
            <span>워치 0{id}</span>
            <strong>{bpm ?? "—"} <small>BPM</small></strong>
            <span>{slot.error || (slot.retries ? "자동 재연결 중 · "+slot.retries+"회" : slot.pending ? "연결 중" : !busy ? "미연결" : !bpm ? "신호 대기" : slot.recovered ? "재연결 성공 · "+slot.recovered+"회" : "실시간")}</span>
            <button type="button" onClick={() => busy ? receiver.stop(id) : receiver.connect(id)}>
              {busy ? "해제" : "연결"}</button>
          </div>;
        })}
        <button type="button" className="ntac-bpm-exit" onClick={() => document.exitFullscreen()}>닫기</button>
      </div>
    </>}
  </details>;
}
