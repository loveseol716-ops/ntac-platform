import { useEffect, useState } from "react";
import { rpc } from "./api.js";

const machines = [["RowErg", "/500m", "2,000m", 4], ["SkiErg", "/500m", "2,000m", 4], ["BikeErg", "/1,000m", "4,000m", 4], ["트레드밀", "/km", "30분 TT 평균", 1]];

const displayName=name=>name==="트레드밀"?"러닝":name;
function parseTime(value, machine) {
  const match = /^(\d{1,2}):([0-5]\d)$/.exec(value.trim());
  if (!match) throw new Error(machine + " 기록을 분:초로 입력해 주세요.");
  return Number(match[1]) * 60 + Number(match[2]);
}

export function PaceStart({available,onSaved}){
 const [busy,lock]=useState(false),[msg,tell]=useState("");
 if(!available.length&&!msg)return null;
 async function start(device,tier){
  lock(true);tell("");
  try{
   const rows=await rpc("nolto_pace_check",{device,tier});
   onSaved(rows);
   tell(displayName(device)+" 임시 페이스를 설정했어요.");
   window.dispatchEvent(new Event("ntac-benchmarks-saved"));
  }catch(e){tell(e.message)}finally{lock(false)}
 }
 return <div className="pace-start">{available.length>0&&<>
 <b>TT를 모른다면</b><p>각 종목을 쉬지 않고 얼마나 이어갈 수 있나요? 답을 고르면 임시 페이스가 저장돼요.</p>
 {available.map(device=><div key={device}><strong>{displayName(device)}</strong><div className="pace-options">{["10분 미만","10~29분","30분 이상"].map((v,i)=><button type="button" key={v} disabled={busy} onClick={()=>start(device,i+1)}>{v}</button>)}</div></div>)}
 <small>젠틀 스웻에서 종목별로 3~5회 보정해요. 실제 TT를 입력하면 보정은 끝나요.</small>
 </>}{msg&&<p role="status">{msg}</p>}</div>
}

function PaceCheck({rows,classId,onSaved}){
 const choices=rows.map((r,i)=>({...r,i})).filter(r=>r.check);
 const [slot,pick]=useState(""),[value,write]=useState(""),[busy,lock]=useState(false),[msg,tell]=useState("");
 const selected=choices.find(r=>String(r.i)===slot)||choices[0];
 if(!selected&&!msg)return null;
 async function record(feel){
  lock(true);
  try{
   const split_seconds=parseTime(value,selected.machine);
   const saved=await rpc("nolto_pace_check",{device:selected.machine,session_id:classId,split_seconds,feel,slot:selected.i});
   const r=saved.find(s=>s.machine===selected.machine);
   tell(displayName(selected.machine)+" "+r.count+"회 기록 완료 · "+(r.done?"자동 질문 종료":"다음 추천에 반영했어요."));
   write("");pick("");onSaved();
  }catch(e){tell(e.message)}finally{lock(false)}
 }
 return <div className="pace-start">{selected&&<>
 <b>오늘 페이스 보정 · {selected.count+1}회차</b>
 <p>실제로 운동한 구간만 기록하세요. 한 종목당 한 수업에 한 번, 최대 5회예요.</p>
 <label>운동 구간<select value={selected.i} disabled={busy} onChange={e=>{pick(e.target.value);write("");tell("")}}>{choices.map(r=><option key={r.i} value={r.i}>{displayName(r.machine)} · {r.label} · {formatPace(r.seconds)}</option>)}</select></label>
 <label>실제 평균 페이스 {machines.find(m=>m[0]===selected.machine)?.[1]}<input disabled={busy} placeholder="분:초" value={value} onChange={e=>write(e.target.value)}/></label>
 <small>체감 강도를 누르면 저장돼요.</small>
 <div className="pace-options">{["쉬웠어요","적당했어요","힘들었어요"].map((v,i)=><button key={v} type="button" disabled={busy||!value.trim()} onClick={()=>record(i-1)}>{v}</button>)}</div>
 </>}{msg&&<p role="status">{msg}</p>}</div>
}

export function SweatPaceSettings({initial,running,onSaved}={}) {
  const records=Object.fromEntries((initial||[]).map(r=>[r.machine,r]));
  if(running)records["트레드밀"]={seconds:running,source:"tt"};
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
          rows.push({ machine, seconds: parseTime(draft.tt, displayName(machine)) / factor, source: "tt" });
        } else if(draft.tt!==undefined&&records[machine]?.source==="tt"){
          throw new Error(displayName(machine)+" 기록을 입력해 주세요.");
        }
      }
      if(!rows.length)throw new Error("변경할 기록을 입력해 주세요.");
      const updated=await rpc("nolto_save_tt",{records:rows});
      onSaved?.(updated);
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
    <p>실내·야외 러닝은 30분 평균 페이스 하나를 사용해요. 에르그는 완주 시간을 분:초로 입력하세요.</p>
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
            <label style={{ display: "block" }}>{displayName(machine)} · {factor === 4 ? test + " 실측 완주 시간" : test + " 페이스 " + unit}
              <input aria-label={displayName(machine) + " 실측 TT"} value={tt} placeholder={factor === 4 ? "예: 8:24" : "예: 5:00"}
                onChange={(e) => change(machine, { tt: e.target.value })} />
            </label>
            {estimate && <small className="muted" style={{ display: "block" }}>
              {saved.done?"훈련 보정":saved.source === "questionnaire" ? "임시 출발 페이스" : thresholdSource ? "역치 추정" : "기존 페이스"} {estimate} {unit}
            </small>}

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
            <strong>{seconds ? `${formatPace(seconds)}${range ? `–${formatPace(high)}` : ""}` : "기준 기록 없음"}</strong>
            {seconds && <small>{unit}{machine === "트레드밀" ? ` · ${(3600 / (high || seconds)).toFixed(1)}${high > seconds ? `–${(3600 / seconds).toFixed(1)}` : ""} km/h` : ""}</small>}
            {source === "calibrated" && <small>훈련 보정</small>}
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
  if (compact) return result.rows?.length ? <PaceTargets targets={result.rows} /> : <p className="g-muted">설정된 페이스 구간이 없어요.</p>;
  return <section className="g-panel">
    <h3>목표 페이스</h3>
    {result.rows?.length ? <PaceTargets targets={result.rows} /> : <p>설정된 페이스 구간이 없어요.</p>}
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
    <PaceStart available={[...new Set(result.rows.filter(r=>!r.seconds).map(r=>r.machine))]} onSaved={()=>refresh(n=>n+1)}/>
    <PaceCheck key={classId} rows={result.rows} classId={classId} onSaved={()=>refresh(n=>n+1)}/>
  </section> : <section className="g-panel"><h3>내 목표 페이스</h3><p className="g-muted">설정된 페이스 구간이 없어요.</p></section>;
}
