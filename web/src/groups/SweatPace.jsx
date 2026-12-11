import { useEffect, useState } from "react";
import { rpc } from "./api.js";

const machines = [["RowErg", "/500m", "2,000m", 4], ["SkiErg", "/500m", "2,000m", 4], ["BikeErg", "/1,000m", "4,000m", 4], ["트레드밀", "/km", "30분 TT 평균", 1]];

function benchmarkFactor(machine, source) {
  if (source === "steady") return 1;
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
