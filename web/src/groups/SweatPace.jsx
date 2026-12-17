import { useEffect, useState } from "react";
import { rpc } from "./api.js";

const machines = [["RowErg", "/500m", "2,000m", 4], ["SkiErg", "/500m", "2,000m", 4], ["BikeErg", "/1,000m", "4,000m", 4], ["트레드밀", "/km", "30분 TT 평균", 1]];

function benchmarkFactor(machine, source) {
  if (source === "steady" || source === "questionnaire") return 1;
  return machines.find(([name]) => name === machine)?.[3] ?? 1;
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
  function parseTime(value, machine) {
    const match = /^(\d{1,2}):([0-5]\d)$/.exec(value.trim());
    if (!match) throw new Error(machine + " 기록을 분:초로 입력해 주세요.");
    return Number(match[1]) * 60 + Number(match[2]);
  }
  async function save(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setFeedback("");
    try {
      const rows = [];
      for (const [machine, record] of Object.entries(records)) {
        if (record.source === "questionnaire" && (record.distance || record.time || record.effort)) {
          if (!record.distance || !record.time || !record.effort)
            throw new Error(machine + " 질문 두 개에 답해 주세요.");
          if (record.effort === "max")
            throw new Error(machine + " 전력 기록만으로는 추정이 어려워요. 일정하게 탄 기록이나 TT를 입력해 주세요.");
          const splitDistance = machine === "BikeErg" ? 1000 : 500;
          const pace = parseTime(record.time, machine) * splitDistance / Number(record.distance);
          const seconds = Math.round(pace * (record.effort === "hard" ? 1.07 : 1));
          rows.push({ machine, seconds, source: "questionnaire" });
        } else if (record.pace.trim()) {
          const seconds = parseTime(record.pace, machine) / benchmarkFactor(machine, record.source);
          rows.push({ machine, seconds, source: record.source });
        } else if (record.previous?.pace) {
          const { pace, source } = record.previous;
          rows.push({ machine, seconds: parseTime(pace, machine) / benchmarkFactor(machine, source), source });
        }
      }
      await rpc("group_save_sweat_paces", { records: rows });
      setRecords(Object.fromEntries(rows.map(({ machine, seconds, source }) =>
        [machine, { pace: formatPace(seconds * benchmarkFactor(machine, source)), source }])));
      setFeedback("페이스 기록을 저장했어요.");
    } catch (e) {
      setFeedback(e.message);
    } finally {
      setBusy(false);
    }
  }
  return <details className="profile-settings">
    <summary>젠틀 스웻 페이스 기록</summary>
    <p className="muted">장비별 TT를 입력하세요. ERG TT가 없다면 짧게 탄 기록과 체감으로 역치 페이스를 추정할 수 있어요.</p>
    {records && <form onSubmit={save}>
      <fieldset disabled={busy}>
        {machines.map(([machine, unit, test, factor]) => {
          const record = records[machine] || {};
          const source = record.source || "tt";
          return <div className="g-fields" key={machine}>
            {factor === 4 && <button type="button" className="g-secondary" onClick={() => change(machine, {
              source: source === "questionnaire" ? "tt" : "questionnaire",
              pace: "", distance: "", time: "", effort: "",
              previous: record.previous || { pace: record.pace || "", source },
              ...(record.previous?.source === (source === "questionnaire" ? "tt" : "questionnaire")
                ? { pace: record.previous.pace, previous: null } : {}),
            })}>
              {source === "questionnaire" ? machine + " TT 입력으로 돌아가기" : machine + " TT가 없어요 · 질문 2개"}
            </button>}
            <label>{machine} 기준<select value={source} onChange={(e) => {
              const nextSource = e.target.value;
              const reset = ["steady", "questionnaire"].includes(source) || nextSource === "questionnaire";
              change(machine, { source: nextSource, distance: "", time: "", effort: "",
                ...(reset ? { pace: "" } : {}) });
            }}>
              <option value="tt">실측 TT</option>
              <option value="estimated">추산 TT</option>
              {factor === 4 && <option value="questionnaire">TT 없음 · 질문으로 추정</option>}
              {source === "steady" && <option value="steady">기존 임시 페이스</option>}
            </select></label>
            {source === "questionnaire" ? <>
              <label>최근에 어느 거리를 탔나요?<select value={record.distance || ""} onChange={(e) => change(machine, { distance: e.target.value })}>
                <option value="">거리 선택</option>
                <option value="500">500m</option>
                <option value="1000">1,000m</option>
              </select></label>
              <label>그 거리의 완주 시간<input value={record.time || ""} placeholder="분:초" onChange={(e) => change(machine, { time: e.target.value })} /></label>
              <label>그때 얼마나 힘들었나요?<select value={record.effort || ""} onChange={(e) => change(machine, { effort: e.target.value })}>
                <option value="">체감 강도 선택</option>
                <option value="easy">여유 있게 계속 탈 수 있었어요</option>
                <option value="hard">힘들었지만 더 탈 수 있었어요</option>
                <option value="max">거의 전력으로 탔어요</option>
              </select></label>
              {record.pace && <p className="muted">저장된 역치 추정 {record.pace}{unit}</p>}
            </> : <label>{machine} {source === "steady" ? `기존 임시 페이스 ${unit}` : factor === 4 ? `${test} 완주 시간` : `${test} ${unit}`}
              <input value={record.pace || ""} placeholder={factor === 4 ? "8:24" : "5:00"} onChange={(e) => change(machine, { pace: e.target.value })} />
            </label>}
          </div>;
        })}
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

const machineLabels = { SkiErg: "Ski", RowErg: "Row", BikeErg: "Bike" };
const deviceName = "(?:ski(?:erg)?|row(?:erg)?|bike(?:erg)?|treadmill|스키|로잉|바이크|트레드밀)";
const deviceList = new RegExp(`^${deviceName}(?:\\s*/\\s*${deviceName})+(?=\\s|$)`, "i");

export function PaceTargets({ targets, tv = false }) {
  const groups = [];
  for (const target of targets) {
    const group = groups.at(-1);
    if (group && group.label === target.label && group.interval === target.interval
        && !group.targets.some((row) => row.machine === target.machine)) {
      group.targets.push(target);
    } else {
      groups.push({ label: target.label, interval: target.interval, targets: [target] });
    }
  }
  return <div className={tv ? "tv-pace-targets" : "g-pace-targets"}>
    {groups.map(({ label, interval, targets: rows }, index) => {
      const heading = rows.length > 1 ? label?.replace(deviceList, "").trim() : label;
      return <div key={index}>
        {(heading || interval) && <p>{[heading, interval].filter(Boolean).join(" · ")}</p>}
        {rows.map(({ machine, seconds, seconds_high: high, source }) => {
          const unit = machines.find(([name]) => name === machine)?.[1];
          const range = high && Math.round(high) !== Math.round(seconds);
          return <div className="g-pace-row" key={machine}>
            <span>{machineLabels[machine] || machine}</span>
            <strong>{seconds ? `${formatPace(seconds)}${range ? `–${formatPace(high)}` : ""}` : "대화 가능한 강도"}</strong>
            {seconds && <small>{unit}{machine === "트레드밀" ? ` · ${(3600 / (high || seconds)).toFixed(1)}${high > seconds ? `–${(3600 / seconds).toFixed(1)}` : ""} km/h` : ""}</small>}
            {source === "steady" && <small>임시 페이스</small>}
            {source === "estimated" && <small>추산 TT 기준</small>}
            {source === "questionnaire" && <small>역치 추정</small>}
          </div>;
        })}
      </div>;
    })}
  </div>;
}

export function ParticipantSweatPaces({ participantId, description }) {
  const [result, setResult] = useState(null);
  useEffect(() => {
    let live = true;
    rpc("group_participant_sweat_targets", { pid: participantId })
      .then((rows) => { if (live) setResult({ participantId, description, rows }); })
      .catch(() => { if (live) setResult({ participantId, description, error: true }); });
    return () => { live = false; };
  }, [participantId, description]);
  if (result?.participantId !== participantId || result?.description !== description)
    return <p role="status">목표 페이스를 불러오는 중이에요.</p>;
  if (result.error) return <p role="alert">목표 페이스를 불러오지 못했어요.</p>;
  return <section className="g-panel">
    <h3>목표 페이스</h3>
    {result.rows?.length ? <PaceTargets targets={result.rows} /> : <p>설정된 페이스 구간이 없어요.</p>}
  </section>;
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
