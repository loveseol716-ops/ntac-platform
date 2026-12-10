import { useEffect, useState } from "react";
import { rpc } from "./api.js";

const machines = [["RowErg", "/500m", "2,000m", 4], ["SkiErg", "/500m", "2,000m", 4], ["BikeErg", "/1,000m", "4,000m", 4], ["트레드밀", "/km", "30분 TT 평균", 1]];

function benchmarkFactor(machine, source) {
  if (source === "steady") return 1;
  return machines.find(([name]) => name === machine)?.[3] ?? 1;
}

export function SweatPaceRule({ description, onChange }) {
  const [machine, setMachine] = useState("RowErg");
  const [label, setLabel] = useState("");
  const [offset, setOffset] = useState("0");
  const room = description.split("\n").filter((line) => line.startsWith("페이스 · ")).length < 8;
  const valid = room && description.length < 9900 && /^-?\d{1,2}$/.test(offset) && label.trim() && !/[·\n\r]/.test(label);
  return <fieldset>
    <legend>젠틀 스웻 · 개인별 페이스</legend>
    <label>구간 이름<input maxLength={44} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="예: 메인 1" /></label>
    <label>장비<select value={machine} onChange={(e) => setMachine(e.target.value)}>
      {machines.map(([name, unit]) => <option key={name} value={name}>{name} {unit}</option>)}
    </select></label>
    <label>TT 대비 초<input type="number" min="-99" max="99" step="1" value={offset} onChange={(e) => setOffset(e.target.value)} /></label>
    <p className="g-muted">−5는 표시 단위당 5초 빠르게, +5는 5초 느리게. 최대 8구간까지 추가할 수 있어요. 추가한 줄은 프로그램 본문에서 수정하거나 지울 수 있어요.</p>
    <button type="button" disabled={!valid} onClick={() => {
      const delta = Number(offset);
      onChange([description.trimEnd(), `페이스 · ${label.trim()} · ${machine} · TT ${delta >= 0 ? "+" : ""}${delta}초`].filter(Boolean).join("\n"));
      setLabel("");
    }}>페이스 구간 추가</button>
  </fieldset>;
}

export function SweatPaceSettings() {
  const [records, setRecords] = useState(null);
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    rpc("group_my_sweat_paces").then((data) => {
      if (live) setRecords(Object.fromEntries(data.map(({ machine, seconds, source }) =>
        [machine, { pace: formatPace(seconds * benchmarkFactor(machine, source)), source }])));
    }).catch((e) => { if (live) setFeedback(e.message); });
    return () => { live = false; };
  }, []);
  function change(machine, patch) {
    setRecords((r) => ({ ...r, [machine]: { pace: "", source: "tt", ...r[machine], ...patch } }));
  }
  async function save(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setFeedback("");
    try {
      const rows = Object.entries(records).filter(([, r]) => r.pace.trim()).map(([machine, r]) => {
        const match = /^(\d{1,2}):([0-5]\d)$/.exec(r.pace.trim());
        if (!match) throw new Error(`${machine} 기록을 분:초로 입력해 주세요.`);
        return { machine, seconds: (Number(match[1]) * 60 + Number(match[2])) / benchmarkFactor(machine, r.source), source: r.source };
      });
      await rpc("group_save_sweat_paces", { records: rows });
      setFeedback("페이스 기록을 저장했어요.");
    } catch (e) {
      setFeedback(e.message);
    } finally {
      setBusy(false);
    }
  }
  return <details className="profile-settings">
    <summary>젠틀 스웻 페이스 기록</summary>
    <p className="muted">RowErg·SkiErg는 2,000m, BikeErg는 4,000m 완주 시간을 분:초로 입력하세요. 추산 기록도 저장할 수 있어요. 트레드밀은 30분 TT 평균 페이스(/km)를 입력하거나 비워서 기존 러닝 TT를 사용하세요.</p>
    {records && <form onSubmit={save}>
      <fieldset disabled={busy}>
        {machines.map(([machine, unit, test, factor]) => <div className="g-fields" key={machine}>
          <label>{machine} {records[machine]?.source === "steady" ? `기존 임시 페이스 ${unit}` : factor === 4 ? `${test} 완주 시간` : `${test} ${unit}`}<input value={records[machine]?.pace || ""} placeholder={factor === 4 ? "8:24" : "5:00"} onChange={(e) => change(machine, { pace: e.target.value })} /></label>
          <label>{machine} 기준<select value={records[machine]?.source || "tt"} onChange={(e) => change(machine, {
            source: e.target.value,
            ...(records[machine]?.source === "steady" ? { pace: "" } : {}),
          })}>
            <option value="tt">실측 TT</option><option value="estimated">추산 TT</option>{records[machine]?.source === "steady" && <option value="steady">기존 임시 페이스</option>}
          </select></label>
        </div>)}
        <button className="primary full">페이스 기록 저장</button>
      </fieldset>
    </form>}
    {feedback && <p role="status">{feedback}</p>}
  </details>;
}

function formatPace(seconds) {
  const whole = Math.round(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

export function PaceTargets({ targets }) {
  return <div className="tv-pace-targets">{targets.map((target, i) => {
    const unit = machines.find(([name]) => name === target.machine)?.[1];
    return <div key={i}>
      <p>{target.label} · {target.machine}</p>
      {target.seconds ? <strong>{formatPace(target.seconds)} <small>{unit}{target.machine === "트레드밀" ? ` · ${(3600 / target.seconds).toFixed(1)} km/h` : ""}</small></strong> : <strong>대화 가능한 강도</strong>}
      {target.source === "steady" && <small>임시 페이스</small>}
      {target.source === "estimated" && <small>추산 TT 기준</small>}
    </div>;
  })}</div>;
}

export function MySweatPaces({ classId, description }) {
  const [result, setResult] = useState(null);
  useEffect(() => {
    let live = true;
    rpc("group_my_sweat_targets", { cid: classId }).then((rows) => {
      if (live) setResult({ classId, description, rows });
    }).catch(() => {
      if (live) setResult({ classId, description, error: true });
    });
    return () => { live = false; };
  }, [classId, description]);
  if (result?.classId !== classId || result?.description !== description) return null;
  if (result.error) return <p role="alert">목표 페이스를 불러오지 못했어요.</p>;
  return result.rows?.length ? <section className="g-panel">
    <h3>내 목표 페이스</h3>
    <PaceTargets targets={result.rows} />
  </section> : null;
}
