import { useEffect, useState } from "react";
import { rpc } from "./api.js";

const machines = [["RowErg", "/500m", "2,000m", 4], ["SkiErg", "/500m", "2,000m", 4], ["BikeErg", "/1,000m", "4,000m", 4], ["트레드밀", "/km", "30분 TT 평균", 1]];

function parseTime(value, machine) {
  const match = /^(\d{1,2}):([0-5]\d)$/.exec(value.trim());
  if (!match) throw new Error(machine + " 기록을 분:초로 입력해 주세요.");
  return Number(match[1]) * 60 + Number(match[2]);
}

export function SweatPaceSettings({initial,onSaved}={}) {
  const [records, setRecords] = useState(()=>initial?Object.fromEntries(initial.map(r=>[r.machine,r])):null);
  const [drafts, setDrafts] = useState({});
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if(initial)return;
    let live = true;
    rpc("group_my_sweat_paces").then((data) => {
      if (live) setRecords(Object.fromEntries(data.map((record) => [record.machine, record])));
    }).catch((e) => { if (live) setFeedback(e.message); });
    return () => { live = false; };
  }, [initial]);

  function change(machine, patch) {
    setDrafts((current) => ({ ...current, [machine]: { ...current[machine], ...patch } }));
    setFeedback("");
  }

  async function save(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setFeedback("");
    try {
      const rows = [];
      for (const [machine, , , factor] of machines) {
        const draft = drafts[machine] || {};
        if (draft.tt?.trim()) {
          rows.push({ machine, seconds: parseTime(draft.tt, machine) / factor, source: "tt" });
        } else if (draft.open && (draft.distance || draft.time || draft.effort)) {
          if (!draft.distance || !draft.time?.trim() || !draft.effort)
            throw new Error(machine + " 질문 두 개에 답해 주세요.");
          if (draft.effort === "max")
            throw new Error(machine + "에서 여유를 남기고 탄 기록을 입력해 주세요.");
          const splitDistance = machine === "BikeErg" ? 1000 : 500;
          const pace = parseTime(draft.time, machine) * splitDistance / Number(draft.distance);
          const seconds = Math.round(pace * (draft.effort === "hard" ? 1.07 : 1));
          rows.push({ machine, seconds, source: "questionnaire" });
        } else if (records[machine] && draft.tt === undefined) {
          rows.push(records[machine]);
        }
      }
      await rpc("group_save_sweat_paces", { records: rows });
      setRecords(Object.fromEntries(rows.map((record) => [record.machine, record])));
      onSaved?.(rows);
      window.dispatchEvent(new Event("ntac-benchmarks-saved"));
      setDrafts({});
      setFeedback("페이스 기록을 저장했어요.");
    } catch (e) {
      setFeedback(e.message);
    } finally {
      setBusy(false);
    }
  }

  return <details className="bm-edit">
    <summary>TT 입력·수정</summary>
    <p>에르그는 완주 시간, 트레드밀은 30분 평균 페이스를 분:초로 입력하세요. 그룹수업에 적용되며 러닝 프로그램 설정은 유지돼요.</p>
    {records && <form onSubmit={save}>
      <fieldset disabled={busy}>
        {machines.map(([machine, unit, test, factor]) => {
          const saved = records[machine];
          const draft = drafts[machine] || {};
          const tt = draft.tt ?? (saved?.source === "tt" ? formatPace(saved.seconds * factor) : "");
          const thresholdSource = ["tt", "estimated"].includes(saved?.source) && factor === 4;
          const estimate = saved && (thresholdSource || saved.source !== "tt")
            ? formatPace(thresholdSource ? saved.seconds * 1.07 : saved.seconds)
            : null;
          return <section key={machine} style={{ marginBottom: "1rem" }}>
            <label style={{ display: "block" }}>{machine} · {factor === 4 ? test + " 실측 완주 시간" : test + " 페이스 " + unit}
              <input aria-label={machine + " 실측 TT"} value={tt} placeholder={factor === 4 ? "예: 8:24" : "예: 5:00"}
                onChange={(e) => change(machine, { tt: e.target.value })} />
            </label>
            {estimate && <small className="muted" style={{ display: "block" }}>
              {saved.source === "questionnaire" ? "임시 출발 페이스" : thresholdSource ? "역치 추정" : "기존 페이스"} {estimate} {unit}
            </small>}
            {factor === 4 && !tt.trim() && <>
              <button type="button" aria-expanded={Boolean(draft.open)}
                style={{ border: 0, padding: "0.25rem 0", background: "transparent", color: "inherit", fontSize: "0.8rem", textDecoration: "underline" }}
                onClick={() => change(machine, { open: !draft.open })}>
                {draft.open ? "질문 닫기" : "실측 기록이 없어요"}
              </button>
              {draft.open && <div style={{ marginTop: "0.5rem" }}>
                <label>1. 최근 500m 또는 1,000m를 몇 분에 탔나요?</label>
                <div className="g-fields">
                  <select aria-label={machine + " 거리"} value={draft.distance || ""} onChange={(e) => change(machine, { distance: e.target.value })}>
                    <option value="">거리 선택</option>
                    <option value="500">500m</option>
                    <option value="1000">1,000m</option>
                  </select>
                  <input aria-label={machine + " 완주 시간"} value={draft.time || ""} placeholder="분:초" onChange={(e) => change(machine, { time: e.target.value })} />
                </div>
                <label>2. 그때 얼마나 힘들었나요?
                  <select value={draft.effort || ""} onChange={(e) => change(machine, { effort: e.target.value })}>
                    <option value="">체감 강도 선택</option>
                    <option value="easy">여유 있게 계속 탈 수 있었어요</option>
                    <option value="hard">힘들었지만 조금 더 탈 수 있었어요</option>
                    <option value="max">거의 전력으로 탔어요</option>
                  </select>
                </label>
              </div>}
            </>}
          </section>;
        })}
        <button className="primary full">TT 기록 저장</button>
      </fieldset>
    </form>}
    {feedback && <p role="status">{feedback}</p>}
  </details>;
}

export function AdminSweatThresholdSettings({ memberId }) {
  const [paces, setPaces] = useState(null);
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    rpc("group_admin_sweat_thresholds", { member_id: memberId }).then((data) => {
      if (live) setPaces(Object.fromEntries(Object.entries(data).map(([machine, seconds]) =>
        [machine, formatPace(seconds)])));
    }).catch((error) => {
      if (live) setFeedback(error.message);
    });
    return () => { live = false; };
  }, [memberId]);

  async function save(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setFeedback("");
    try {
      const records = Object.entries(paces).filter(([, pace]) => pace.trim()).map(([machine, pace]) => {
        const seconds = parseTime(pace, machine);
        if (seconds < 30 || seconds > 1200) throw new Error(machine + " 페이스는 0:30~20:00으로 입력해 주세요.");
        return { machine, seconds };
      });
      await rpc("group_admin_save_sweat_thresholds", { member_id: memberId, records });
      setFeedback("코치 역치 페이스를 저장했어요.");
    } catch (error) {
      setFeedback(error.message);
    } finally {
      setBusy(false);
    }
  }

  return <details className="profile-settings">
    <summary>젠틀 스웻 · 코치 역치 페이스</summary>
    <p className="muted">입력한 값이 해당 장비 추천에 우선 적용돼요. 비우고 저장하면 회원 기록 기준으로 돌아가요.</p>
    {paces && <form onSubmit={save}>
      <fieldset disabled={busy}>
        {machines.filter(([, , , factor]) => factor === 4).map(([machine, unit]) =>
          <label key={machine}>{machine} {unit}
            <input value={paces[machine] || ""} placeholder="예: 2:05"
              onChange={(event) => setPaces({ ...paces, [machine]: event.target.value })} />
          </label>
        )}
        <button className="primary full">역치 페이스 저장</button>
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
            {source === "questionnaire" && <small>임시 출발 페이스</small>}
            {source === "coach" && <small>코치 설정 역치</small>}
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
