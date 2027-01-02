import { useEffect, useState } from "react";
import { rpc } from "./api.js";

const machines = [["RowErg", "/500m", "2,000m", 4], ["SkiErg", "/500m", "2,000m", 4], ["BikeErg", "/1,000m", "4,000m", 4], ["트레드밀", "/km", "30분 TT 평균", 1]];

const displayName=name=>name==="트레드밀"?"러닝":name;
function parseTime(value, machine) {
  const match = /^(\d{1,2}):([0-5]\d)$/.exec(value.trim());
  if (!match) throw new Error(machine + " 기록을 분:초로 입력해 주세요.");
  return Number(match[1]) * 60 + Number(match[2]);
}

export function SweatPaceSettings({initial,running,onSaved,memberId}={}) {
  const records=Object.fromEntries((initial||[]).map(r=>[r.machine,r]));
  if(running)records["트레드밀"]={seconds:running,source:"tt"};
  const [total,setTotal]=useState(false);
  const [drafts, setDrafts] = useState({});
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);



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
          rows.push({ machine, seconds: parseTime(draft.tt, displayName(machine)) / (total?factor:1), source: "tt" });
        } else if(draft.tt!==undefined&&records[machine]?.source==="tt"){
          throw new Error(displayName(machine)+" 기록을 입력해 주세요.");
        }
      }
      if(!rows.length)throw new Error("변경할 기록을 입력해 주세요.");
      const updated=memberId ? await rpc("nolto_admin_tt",{member_id:memberId,records:rows}) : await rpc("nolto_save_tt",{records:rows});
      onSaved?.(updated);
      if(!memberId)window.dispatchEvent(new Event("ntac-benchmarks-saved"));
      setDrafts({});
      setFeedback("페이스 기록을 저장했어요.");
    } catch (e) {
      setFeedback(e.message);
    } finally {
      setBusy(false);
    }
  }

  return <details className={memberId?"profile-settings":"bm-edit"}>
    <summary>TT 입력·수정</summary>
    <p>TT를 모르면 예상 페이스를 분:초로 입력하세요. 입력한 종목만 TV에 추천이 나와요. 러닝은 개인 훈련에도 반영돼요.</p>
    {records && <form onSubmit={save}>
      <fieldset disabled={busy}>
        <label>에르그 입력 방식<select value={total?"total":"pace"} onChange={e=>setTotal(e.target.value==="total")} disabled={machines.slice(0,3).some(([m])=>drafts[m])}><option value="pace">평균 페이스</option><option value="total">완주 시간</option></select></label>
        {machines.map(([machine, unit, test, factor]) => {
          const saved = records[machine];
          const draft = drafts[machine] || {};
          const tt = draft.tt ?? (saved?.source === "tt" ? formatPace(saved.seconds * (total?factor:1)) : "");
          return <section key={machine} style={{ marginBottom: "1rem" }}>
            <label style={{ display: "block" }}>{displayName(machine)} · {factor === 4 && total ? test + " 완주 시간" : (factor===1?"30분 ":"")+"페이스 "+unit}
              <input aria-label={displayName(machine) + " 기준 TT"} value={tt} placeholder={factor === 1 ? "예: 5:00" : total?"예: 8:24":"예: 2:06"}
                onChange={(e) => change(machine, { tt: e.target.value })} />
            </label>
            {factor===4 && !total && saved?.source==="tt" && draft.tt===undefined && <small>현재 {test} 완주 시간 {formatPace(saved.seconds*4)}</small>}

          </section>;
        })}
        <button className="primary full">TT 기록 저장</button>
      </fieldset>
    </form>}
    {feedback && <p role="status">{feedback}</p>}
  </details>;
}

export function AdminSweatThresholdSettings({memberId}){
  const [result,set]=useState(null);
  useEffect(()=>{
    let live=true;
    rpc("nolto_admin_tt",{member_id:memberId}).then(data=>{
      if(live)set({memberId,data});
    }).catch(e=>{if(live)set({memberId,error:e.message})});
    return ()=>{live=false};
  },[memberId]);
  if(result?.memberId!==memberId)return null;
  if(result.error)return <p role="alert">{result.error}</p>;
  return <SweatPaceSettings key={memberId} memberId={memberId} initial={result.data.paces} running={result.data.running} onSaved={data=>set({memberId,data})}/>;
}

function formatPace(seconds) {
  const whole = Math.round(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

const machineLabels = { 트레드밀:"러닝", SkiErg: "Ski", RowErg: "Row", BikeErg: "Bike" };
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
        {rows.map(({ machine, seconds, seconds_high: high }) => {
          const unit = machines.find(([name]) => name === machine)?.[1];
          const range = high && Math.round(high) !== Math.round(seconds);
          return <div className="g-pace-row" key={machine}>
            <span>{machineLabels[machine] || machine}</span>
            <strong>{seconds ? `${formatPace(seconds)}${range ? `–${formatPace(high)}` : ""}` : "기준 기록 없음"}</strong>
            {seconds && <small>{unit}{machine === "트레드밀" ? ` · ${(3600 / (high || seconds)).toFixed(1)}${high > seconds ? `–${(3600 / seconds).toFixed(1)}` : ""} km/h` : ""}</small>}
          </div>;
        })}
      </div>;
    })}
  </div>;
}

export function ParticipantSweatPaces({ participantId, description, revision, compact = false }) {
  const [result, setResult] = useState(null);
  useEffect(() => {
    let live = true;
    const refresh = () => rpc("group_participant_sweat_targets", { pid: participantId })
      .then((rows) => { if (live) setResult({ participantId, description, rows }); })
      .catch(() => { if (live) setResult({ participantId, description, error: true }); });
    refresh();
    const timer = compact ? setInterval(refresh, 10000) : null;
    return () => { live = false; if (timer) clearInterval(timer); };
  }, [participantId, description, revision, compact]);
  if (result?.participantId !== participantId || result?.description !== description)
    return <p role="status">목표 페이스를 불러오는 중이에요.</p>;
  if (result.error) return <p role="alert">목표 페이스를 불러오지 못했어요.</p>;
  if (compact) return result.rows?.length ? <PaceTargets targets={result.rows} /> : <p className="g-muted">입력한 TT에 해당하는 구간이 없어요.</p>;
  return <section className="g-panel">
    <h3>목표 페이스</h3>
    {result.rows?.length ? <PaceTargets targets={result.rows} /> : <p>입력한 TT에 해당하는 구간이 없어요.</p>}
  </section>;
}

export function MySweatPaces({ classId, description }) {
  const [result, setResult] = useState(null);
  const [v,refresh]=useState(0);
  useEffect(()=>{
   const reload=()=>refresh(n=>n+1);
   window.addEventListener("ntac-benchmarks-saved",reload);
   return ()=>window.removeEventListener("ntac-benchmarks-saved",reload);
  },[]);
  useEffect(() => {
    let live = true;
    rpc("group_my_sweat_targets", { cid: classId }).then((rows) => {
      if (live) setResult({ classId, description, rows });
    }).catch(() => {
      if (live) setResult({ classId, description, error: true });
    });
    return () => { live = false; };
  }, [classId, description,v]);
  if (result?.classId !== classId || result?.description !== description) return null;
  if (result.error) return <p role="alert">목표 페이스를 불러오지 못했어요.</p>;
  return result.rows?.length ? <section className="g-panel">
    <h3>내 목표 페이스</h3>
    <PaceTargets targets={result.rows} />
    <small>프로필 → 운동 기록에서 TT를 입력하거나 수정하세요. 기록을 모르면 예상 페이스도 괜찮아요.</small>
  </section> : <section className="g-panel"><h3>내 목표 페이스</h3><p className="g-muted">입력한 TT에 해당하는 구간이 없어요. 프로필 → 운동 기록에서 원하는 종목만 입력하세요.</p></section>;
}
