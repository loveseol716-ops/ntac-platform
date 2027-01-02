import {scaleLabel,scaleValue,coachNotes} from "./seasonEnglish.js";
import {AthleteBoard} from "./AthleteBoard.jsx";
import { useState, useEffect } from "react";
import { supabase } from "../lib/supabase.js";
import "./Season01.css";

async function get(name,params={}) {
  const {data,error}=await supabase.rpc("nolto_"+name,params);
  if(error) throw error;
  return data;
}
const hint="Loads in kg (M/F). ×2 indicates load per hand. The starting bar is for warm-up only. Use your training history, RIR and technique to guide working sets.";
function Scales({rows}){
  return <><div className="ns-scroll"><table><thead><tr>{["Block · Movement","L1","L2","L3"].map(t=><th key={t}>{t}</th>)}</tr></thead>
    <tbody>{rows.map((s,i)=><tr key={i}><th>{s.block} · {scaleLabel(s.label)}<small>{s.kind==="g"?"Gymnastics":"Strength"}</small></th>{s.v.map((v,j)=><td key={j} data-level={"L"+(j+1)}>{scaleValue(v)}</td>)}</tr>)}</tbody></table></div><small>{hint}</small></>
}
function trainingNote(rule){
 if(!rule)return "";
 if(rule.mode==="test")return "1RM 테스트 · 코치와 시도 중량 결정 · 성공한 최고 중량만 기록";
 if(!rule.pct)return "훈련 중량 비율을 입력하세요.";
 const firstPct=Math.round(rule.pct*6)/10;
 return "첫 참여 시 1RM의 "+firstPct+"% · 훈련 기준의 "+rule.pct+"% · RPE "+rule.lo+(rule.lo===rule.hi?"":"–"+rule.hi)
  +(rule.mode==="deload"?" · 디로딩 기록은 다음 추천에서 제외":" · 기록이 없으면 코치와 결정");
}
export function SeasonDesk({onChange}){
 const [data,set]=useState(null),[day,pick]=useState(""),[i,tab]=useState(0),[busy,lock]=useState(false),[msg,say]=useState(""),[edit,write]=useState(null);
 async function refresh(){
   const r=await get("season"); set(r);
   pick(old=>old||r.weeks.find(w=>w.queued&&!w.approved)?.ws||r.weeks.find(w=>!w.approved)?.ws||r.weeks[0]?.ws);
 }
 useEffect(()=>{refresh().catch(e=>say(e.message))},[]);
 const w=data?.weeks.find(x=>x.ws===day),x=w?.items[i];
 async function commit(action){
   const bomb=w.items.find(r=>r.class_type_id==="bomb_strength");
   const note=bomb?.movements?.[0]?.exercise_id==="clean_jerk" ? trainingNote(bomb.complex_load):"";
   if(action==="approve"&&!window.confirm(day+" 주간 수업 4개를 공개할까요?"+(note?"\\nBomb Strength · "+note:"")))return;
   lock(true);say("");
   try{
    const edits=w.items.map((r,j)=>({description:r.description,ops:r.ops,...(i===j?edit:{})}));
    const r=await get("season",{action,d:day,version:w.rev,edits:action==="edit"?edits:null});
    write(null); await refresh(); say(action==="edit"?"Draft saved":r.created+" classes published");onChange();
   }catch(e){say(e.message)}finally{lock(false)}
 }
 const [view,mode]=useState(0);
 const status=v=>v.approved?"Published":v.queued?"Pending approval":"Scheduled";
 const n=data?.weeks.findIndex(r=>r.ws===day)??0;
 const fmt=offset=>new Date(Date.parse(day)+offset*86400000).toISOString().slice(5,10).replace("-",".");
 return <section className="ns ns-desk">
 <div className="nd-head"><div><div className="nd-tag">NOLTO　/　2027 SEASON 01</div><div className="nd-title">Weekly Program Review</div></div>
 {x&&<div className="nd-date">{fmt(0)} – {fmt(6)}　<b>{status(w)}</b></div>}
 <button disabled={busy||!!edit} onClick={()=>refresh().catch(e=>say(e.message))}>Refresh</button></div>
 {msg&&<p role="status">{msg}</p>}
 {x&&<>
 <div className="nd-weeks">{data.weeks.map((v,j)=><button title={v.ws+" · "+status(v)} key={v.ws} disabled={busy||!!edit} aria-pressed={v.ws===day} onClick={()=>{pick(v.ws);say("")}}>W{String(j+1).padStart(2,"0")}</button>)}</div>
 <div className="nd-tabs">{w.items.map((r,j)=><button disabled={busy||!!edit} key={r.class_type_id} aria-pressed={i===j} onClick={()=>{tab(j);say("")}}>{r.title}</button>)}</div>
 <div className="nd-tools"><div>{["Athlete","Coach","TV Scaling"].map((v,j)=><button key={j} disabled={!!edit} aria-pressed={j===view} onClick={()=>mode(j)}>{v}</button>)}</div>
 {!edit&&!w.approved&&<button disabled={busy} onClick={()=>write({description:x.description,ops:x.ops,scales:x.scales,at:x.at,movements:x.movements,...(x.complex_load?.pct?{complex_pct:x.complex_load.pct}:{}),reviewed:false})}>Edit Class & TV</button>}</div>
 {!edit&&x.complex_load&&x.movements?.[0]?.exercise_id==="clean_jerk"&&<p>{trainingNote(x.complex_load)}</p>}
 {edit?<form onSubmit={e=>{e.preventDefault();if(!busy)commit("edit")}}><fieldset disabled={busy}>
 <small>Write the athlete WOD in English. Update the TV settings below to match any changes.</small>
 {["description","ops"].map(k=><label key={k}>{k==="ops"?"Coach Notes · 6 Athletes":"ATHLETE WOD"}<textarea required rows={k==="ops"?4:16} value={k==="ops"?coachNotes(edit[k]):edit[k]} onChange={e=>write({...edit,[k]:e.target.value,reviewed:false})}/></label>)}
 {x.complex_load&&edit.movements?.[0]?.exercise_id==="clean_jerk"&&<section className="nd-panel">
 <b>{trainingNote({...x.complex_load,pct:edit.complex_pct})}</b>
 {x.complex_load.mode!=="test"&&<label>훈련 중량 비율 (%)<input type="number" required min="1" max="150" step="0.5" value={edit.complex_pct} onChange={e=>write({...edit,complex_pct:e.target.value===""?"":Number(e.target.value),reviewed:false})}/></label>}
 <small>같은 강도의 콤플렉스 훈련 기록을 우선합니다. 기록이 없으면 최근 180일 내 등록한 클린앤저크 1RM의 60%에 주차별 비율을 곱합니다. 두 기록이 모두 없으면 코치와 결정합니다.</small>
 </section>}
 <PrescriptionEditor rule={x.complex_load} edit={edit} change={patch=>write({...edit,...patch,reviewed:false})}/>
 <label className="nt-check"><input type="checkbox" required checked={edit.reviewed} onChange={e=>write({...edit,reviewed:e.target.checked})}/>I checked that movements, sets, timing and scaling match the WOD.</label>
 {msg&&<p role="alert">{msg}</p>}
 <button type="submit" className="nt-save" disabled={!edit.reviewed}>Save Class & TV</button> <button type="button" onClick={()=>{write(null);say("")}}>Cancel</button></fieldset></form>:view===0?<AthleteBoard description={x.description} title={x.title}/>:view===1?<div className="nd-panel"><b>Coach Notes · 6 Athletes · {x.name}</b><p>{coachNotes(x.ops)}</p>
 {x.movements?.[0]?.sets?.length>0&&<><b>Working Sets</b><p>{x.movements[0].sets.map((s,j)=>"Set "+(j+1)+"　"+s.reps+" reps · RIR "+s.rir).join("\n")}</p></>}</div>:<div className="nd-panel"><b>Personalized TV Scaling · {x.name}</b><p>{x.at.map((v,j)=>"ABC"[j]+" · "+v+" min").join("　")}</p><Scales rows={x.scales}/></div>}
 <div className="nd-foot"><span>{w.approved?"Published":fmt(-2)+" Sat 09:00 – "+fmt(-1)+" Sun 23:59　·　Final approval by Coach Seol or Coach Yoon"}</span>
 {data.canApprove&&w.queued&&!w.approved&&<button aria-pressed="true" disabled={!!edit||busy} onClick={()=>commit("approve")}>W{n+1} Approve & Publish All 4 Classes</button>}</div>
 </>}
 </section>
}
const lifts={
 back_squat:"Back Squat",front_squat:"Front Squat",bench_press:"Bench Press",deadlift:"Deadlift",pendlay_row:"Pendlay Row",
 overhead_press:"Overhead Press",push_press:"Push Press",push_jerk:"Push Jerk",power_clean:"Power Clean",hang_power_clean:"Hang Power Clean",clean_jerk:"Clean & Jerk",snatch:"Snatch",
 double_db_bp:"DB Bench Press", double_kb_dl:"KB Deadlift"
};
const replaceAt=(a,i,v)=>a.map((r,j)=>j===i?v:r);
function PrescriptionEditor({edit,change,rule}){
 const {scales,at,movements}=edit;
 const m=movements?.[0];
 const main=patch=>change({movements:[{...m,...patch,...(patch.sets?{target_reps:patch.sets[0].reps}:{})}]});
 const complex=rule&&m?.exercise_id==="clean_jerk";
 const blocks=["A","B","C"];
 return <>
 {m?.training_type==="strength"&&<section className="nd-panel">
 <strong>TV1 · Recommended Loads</strong>
 {!complex&&<small>Loads use each athlete’s history, reps and RIR. If no record is available, the coach sets the load.</small>}
 <div className="ns-flex">
 <label>Exercise History<select value={m.exercise_id} onChange={e=>{
 const id=e.target.value;
 main({exercise_id:id,label:lifts[id],load_basis:id.startsWith("double_")?"each":"total",record_use:id==="clean_jerk"&&rule?.mode==="test"?"strength_estimate":"log_only"});
 }}>{Object.entries(lifts).map(([id,t])=><option key={id} value={id}>{t}</option>)}</select></label>
 <label>TV Display Name<input required maxLength={48} value={m.label} onChange={e=>main({label:e.target.value})}/></label>
 {!complex&&<label>Use of Today’s Result<select value={m.record_use} onChange={e=>main({record_use:e.target.value})}><option value="log_only">Log only</option><option value="strength_estimate">Estimate future loads</option></select></label>}</div>
 <div className="nt-sets">{m.sets.map((s,i)=><div key={i}><b>Set {i+1}</b>{["reps","rir"].map(k=><label key={k}>{k==="reps"?"Reps":"RIR"}<input type="number" required min={k==="reps"?1:0} max={k==="reps"?30:5} step={k==="reps"?1:0.5} value={s[k]} onChange={e=>main({sets:replaceAt(m.sets,i,{...s,[k]:e.target.value===""?"":+e.target.value})})}/></label>)}</div>)}</div>
 <div className="ns-flex"><button type="button" disabled={m.sets.length>=12} onClick={()=>main({sets:[...m.sets,m.sets.at(-1)]})}>+ Add Set</button>
 <button type="button" disabled={m.sets.length<=1} onClick={()=>main({sets:m.sets.slice(0,-1)})}>Remove Last Set</button></div>
 {m.sets.some(s=>+s.reps + +s.rir>15)&&<p>Check with the coach when reps plus RIR exceed 15.</p>}
 </section>}
 <section className="nd-panel"><strong>{m?.training_type==="strength"?"TV2":"TV1"} · Movements & Loads by Block</strong>
 <small>Enter minutes from the start of class, including transitions. Use 0.5 for 30 seconds.</small>
 <div className="ns-flex">{blocks.map((b,i)=><label key={b}>{b} Start (min)<input type="number" required min={0} max={60} step="any" value={at[i]} onChange={e=>change({at:replaceAt(at,i,e.target.value===""?"":+e.target.value)})}/></label>)}</div>
 <small>Enter loads in kg as M/F (e.g. 20/15). Matching movement names use the athlete’s saved level.</small>
 {scales.map((s,i)=>{
 const row=patch=>change({scales:replaceAt(scales,i,{...s,...patch})});
 return <div key={i} className="nt-scale">
 <label>Block<select value={s.block} onChange={e=>row({block:e.target.value})}>{blocks.map(b=><option key={b}>{b}</option>)}</select></label>
 <label>Category<select value={s.kind} onChange={e=>row({kind:e.target.value})}><option value="s">Strength</option><option value="g">Gymnastics</option></select></label>
 <label>Movement<input required maxLength={24} value={scaleLabel(s.label)} onChange={e=>row({label:e.target.value})}/></label>
 {s.v.map((v,j)=><label key={j}>L{j+1}<input required maxLength={32} value={scaleValue(v)} onChange={e=>row({v:replaceAt(s.v,j,e.target.value)})}/></label>)}
 <button type="button" onClick={()=>change({scales:scales.filter((_,j)=>i!==j)})}>Remove</button></div>
 })}
 <button type="button" disabled={scales.length>=24} onClick={()=>change({scales:[...scales,{block:"A",kind:"s",label:"",v:["","",""]}]})}>+ Add TV Movement</button>
 <details><summary>TV Scaling Preview</summary><Scales rows={scales}/></details></section>
 </>;
}

const questions=[
 ["strength","바벨 운동을 할 때 어느 정도 도움이 필요한가요?",["기본 자세부터 배우고 있어요","코치가 중량을 정해 주면 자세를 유지해요","목표 횟수와 남은 힘에 맞춰 직접 중량을 조절해요"]],
 ["gym","맨몸 운동을 반복할 때 보통 어느 정도 보조가 필요한가요?",["높이를 낮추거나 지지대가 필요해요","밴드나 부분 동작으로 반복해요","보조 없이 전체 범위로 반복해요"]],
 ["ref","TV에 어떤 중량을 표시할까요?",["남·여 모두","남성 기준","여성 기준"]]
];
const refValues=["both","male","female"];
const choiceValue=(key,index)=>key==="ref"?refValues[index]:index+1;

export function FirstClassSetup({active,children,onLogout}){
 const [phase,phaseTo]=useState("loading");
 const [step,go]=useState(0);
 const [answers,setAnswers]=useState({});
 const [busy,lock]=useState(false);
 const [error,report]=useState("");
 const [attempt,retry]=useState(0);
 useEffect(()=>{
   if(!active)return;
   let live=true;
   get("profile").then(p=>{
     if(!live)return;
     if(typeof p?.configured!=="boolean")throw new Error("설정 상태를 확인할 수 없습니다.");
     phaseTo(p.configured?"ready":"questions");
   }).catch(()=>{if(live)phaseTo("failed")});
   return ()=>{live=false};
 },[active,attempt]);
 if(!active||phase==="ready")return children;
 const question=questions[step];
 async function finish(){
   if(busy||questions.some(([key])=>answers[key]==null))return;
   lock(true);report("");
   try{
     const saved=await get("profile",{settings:answers});
     if(!saved?.configured||questions.some(([key])=>saved[key]!==answers[key]))throw new Error();
     phaseTo("ready");
   }catch{report("저장하지 못했어요. 선택한 답은 그대로 있으니 다시 시도해 주세요.")}
   finally{lock(false)}
 }
 return <main className="groups nt-intro">
 <section className="ns nt-level" aria-label="그룹수업 첫 설정">
 <div className="nt-caption">NOLTO　/　PROGRAM 2.0</div>
 {phase==="loading"?<p role="status">수업 설정을 확인하고 있어요.</p>:phase==="failed"?<>
 <p role="alert">수업 설정을 불러오지 못했어요.</p>
 <button type="button" onClick={()=>{phaseTo("loading");retry(v=>v+1)}}>다시 불러오기</button>
 </>:<>
 <div className="nt-progress" aria-hidden="true">{questions.map(([key],i)=><span key={key} className={i<=step?"filled":""}/>)}</div>
 <div aria-live="polite" aria-atomic="true">
 {question?<><small>{step+1} / 3　·　{["근력","짐네스틱","TV 중량 표시"][step]}</small>
 <h1>{question[1]}</h1></>:<h1>이대로 수업을 시작할까요?</h1>}
 </div>
 {question?<div key={step}>
 <p>{["평소 운동하는 모습을 골라 주세요. 수업 TV에 나에게 맞는 동작과 중량을 안내해 드려요.","무리 없이 여러 번 할 수 있는 동작을 기준으로 골라 주세요.","남녀 중량이 함께 적힌 동작에 적용돼요. 메인 바벨 중량은 개인 운동 기록으로 계산해요."][step]}</p>
 <div className="nt-choices">{question[2].map((answer,i)=>{
 const value=choiceValue(question[0],i);
 return <button type="button" key={answer} aria-pressed={answers[question[0]]===value} onClick={()=>{
 setAnswers({...answers,[question[0]]:value});go(step+1);
 }}>{answer}<span aria-hidden="true">›</span></button>
 })}</div></div>:<>
 <div className="nt-review">{questions.map(([key,,choices],i)=><div key={key}><small>{["근력","짐네스틱","TV 중량"][i]}</small><b>{key==="ref"?choices[refValues.indexOf(answers.ref)]:"L"+answers[key]+" · "+["기초","표준","애슬릿"][answers[key]-1]}</b></div>)}</div>
 <p>나중에 내 프로필에서 수업 난이도를 바꿀 수 있어요.</p>
 {error&&<p role="alert">{error}</p>}
 <button className="nt-save" type="button" disabled={busy} onClick={finish}>{busy?"저장 중…":"저장하고 시작하기"}</button>
 </>}
 {step>0&&<button className="nt-previous" type="button" disabled={busy} onClick={()=>{go(step-1);report("")}}>‹ 이전</button>}
 </>}
 </section>
 <button className="nt-exit" type="button" disabled={busy} onClick={onLogout}>로그아웃</button>
 </main>
}

export function LevelSettings({labels=[],onSave}){
 const [p,set]=useState(null),[msg,say]=useState(""),[busy,lock]=useState(false);
 useEffect(()=>{get("profile").then(set).catch(e=>say(e.message))},[]);
 async function save(){
  lock(true);try{set(await get("profile",{settings:p}));await onSave?.();say("저장했습니다.")}catch(e){say(e.message)}finally{lock(false)}
 }
 const skills=[
 ["당기기","당기기 동작은 어디까지 반복할 수 있나요?",["링 로우","밴드 풀업","반동 없는 풀업 이상"]],
 ["월워크","월워크는 어디까지 올라갔다가 내려올 수 있나요?",["박스에 발 올리기","벽 중간까지","벽 가까이 끝까지"]],
 ["머슬업","머슬업 수업에서 반복할 수 있는 동작은 무엇인가요?",["링 로우","풀업","바 머슬업"]]
 ];
 const keys=[...new Set([...labels,...Object.keys(p?.overrides||{})])].filter(k=>!skills.some(([name])=>name===k));
 return <details className="ns nt-level"><summary>내 수업 난이도 {p&&" · 근력 L"+p.strength+" / 짐네스틱 L"+p.gym}</summary>
 <small>평소 컨디션을 기준으로 골라 주세요. 메인 바벨 중량은 개인 운동 기록으로 계산합니다.</small>
 {p&&<fieldset disabled={busy}>{questions.map(([key,title,choices])=><div className="nt-q" key={key}><b>{title}</b><div>{choices.map((answer,i)=>{
 const value=choiceValue(key,i);
 return <button type="button" key={answer} aria-pressed={p[key]===value} onClick={()=>{set({...p,[key]:value});say("")}}>{key!=="ref"&&<span>L{i+1}　</span>}{answer}</button>
 })}</div></div>)}
 <small>수업에서 ‘기초’를 고르면 한 단계 낮춰요. ‘도전’을 골라도 기술 레벨은 유지해요.</small>
 <details><summary>당기기 · 월워크 · 머슬업 따로 설정</summary>
 <small>잘하는 동작과 연습 중인 동작을 따로 선택하세요. 같은 이름의 TV 항목에만 적용돼요.</small>
 {skills.map(([key,title,answers])=><div key={key} className="nt-q"><b>{title}</b><div>{answers.map((answer,i)=><button key={answer} type="button" aria-pressed={Number(p.overrides?.[key])===i+1} onClick={()=>{set({...p,overrides:{...p.overrides,[key]:i+1}});say("")}}>{answer}</button>)}</div>
 {p.overrides?.[key]?<button type="button" onClick={()=>{const overrides={...p.overrides};delete overrides[key];set({...p,overrides});say("")}}>기본 레벨로 되돌리기</button>:<small>기본 L{p.gym} 적용 중</small>}</div>)}
 </details>
 {keys.length>0&&<details><summary>동작별로 다르게 설정하기 · 같은 이름의 수업 항목에 적용</summary><div className="ns-flex">{keys.map(k=><label key={k}>{scaleLabel(k)} <select value={p.overrides[k]||0} onChange={e=>{const overrides={...p.overrides};if(+e.target.value)overrides[k]=+e.target.value;else delete overrides[k];set({...p,overrides});say("")}}>{[0,1,2,3].map(v=><option key={v} value={v}>{v?"L"+v:"기본"}</option>)}</select></label>)}</div></details>}
 <button className="nt-save" type="button" onClick={save}>내 기준 저장</button></fieldset>}{msg&&<p role="status">{msg}</p>}</details>
}
export function SeasonGuide({cid,admin=false,difficulty}){
 const [g,set]=useState(null),[msg,say]=useState(""),[busy,lock]=useState(false);
 useEffect(()=>{let active=true;set(null);say("");get("guide",{cid}).then(r=>{if(active)set(r)}).catch(e=>{if(active)say(e.message)});return()=>{active=false}},[cid,difficulty]);
 async function update(cmd=null){lock(true);try{set(await get("guide",{cid,cmd}));say("")}catch(e){say(e.message)}finally{lock(false)}}
 if(!g)return msg?<small>{msg}</small>:null;
 return <section className="ns">{admin?<><b>Coach Notes · 6 Athletes</b><p>{coachNotes(g.ops)}</p>
 {<><b>{g.strength?"TV2":"TV1"} · {g.pin==="auto"?(g.anchor?"Live clock":"Scheduled time"):g.pin+" pinned"}</b><div className="ns-flex">{["auto","start","A","B","C"].map((v,j)=><button disabled={busy} key={v} onClick={()=>update(v)}>{["Auto","Start Warm-Up","Pin A","Pin B","Pin C"][j]}</button>)}</div></>}
 <Scales rows={g.levels||[]}/></>:null}{msg&&<p>{msg}</p>}</section>
}
