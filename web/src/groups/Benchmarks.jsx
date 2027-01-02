import { PaceStart, SweatPaceSettings } from "./SweatPace.jsx";
import {useEffect,useState} from "react";
import {rpc} from "./api.js";
import {CORE_LIFTS} from "./coreLifts.js";
import "./Benchmarks.css";

const priority=["back_squat","hang_power_clean","deadlift","bench_press","clean_jerk","snatch"];
const erg=[["RowErg","2,000m",500],["SkiErg","2,000m",500],["BikeErg","4,000m",1000]];
function paceLabel(r){
 if(r.done)return "훈련 보정 · "+r.count+"회";
 if(["steady","questionnaire"].includes(r.source))return "임시 · "+(r.count||0)+"회 보정";
 return "추정 페이스";
}
function time(seconds){
 const t=Math.round(seconds);
 return Math.floor(t/60)+":"+String(t%60).padStart(2,"0");
}
function LiftEntry({maxes,onSaved}){
 const [id,choose]=useState(""),[kg,weight]=useState(""),[date,measure]=useState(""),[msg,tell]=useState(""),[busy,lock]=useState(false);
 const day=offset=>new Date(Date.now()+32400000-offset*86400000).toISOString().slice(0,10);
 function change(next){
  choose(next);weight(maxes[next]?.weight??"");measure(maxes[next]?.lift_date||day(0));tell("");
 }
 async function save(e){
  e.preventDefault();
  if(busy||!id)return;
  if(maxes[id]&&!window.confirm("이 종목의 기존 1RM "+maxes[id].weight+"kg을 "+kg+"kg으로 변경할까요?"))return;
  lock(true);tell("");
  try{
   const result=await rpc("nolto_save_my_max",{lift_id:id,kg:Number(kg),tested:date});
   onSaved(id,{weight:Number(kg),lift_date:date,basis:"measured",personal:true});
   window.dispatchEvent(new Event("ntac-benchmarks-saved"));
   tell(result.updated?"저장했어요. 참여 중이거나 예정된 수업의 추천 중량을 갱신했어요.":"저장했어요. 다음 수업부터 추천 중량에 반영돼요.");
  }catch(err){tell(err.message||"저장하지 못했어요. 다시 시도해 주세요.")}
  finally{lock(false)}
 }
 return <details className="bm-edit">
 <summary>1RM 입력·수정</summary>
 <form onSubmit={save}><fieldset disabled={busy}>
 <label>종목<select required value={id} onChange={e=>change(e.target.value)}>
 <option value="">종목 선택</option>
 {[...CORE_LIFTS].sort((a,b)=>(priority.includes(a.id)?priority.indexOf(a.id):99)-(priority.includes(b.id)?priority.indexOf(b.id):99)).map(l=><option key={l.id} value={l.id}>{l.name}</option>)}
 </select></label>
 <label>1RM · 바벨 포함 총중량 (kg)<input required type="number" inputMode="decimal" min="7.5" max="600" step="0.01" placeholder="예: 82.5" value={kg} onChange={e=>{weight(e.target.value);tell("")}}/></label>
 <label>측정일<input required type="date" min={day(180)} max={day(0)} value={date} onChange={e=>{measure(e.target.value);tell("")}}/></label>
 <small>최근 180일 이내에 한 번 성공한 중량을 입력하세요. 이후 새 수업 기록에 따라 추천 중량이 조정돼요.</small>
 <button disabled={busy||!id} type="submit">{busy?"저장 중…":"1RM 저장"}</button>
 </fieldset></form>
 {msg&&<p role="status">{msg}</p>}
 </details>
}
export default function Benchmarks(){
 const [data,set]=useState(null),[error,fail]=useState(false),[version,retry]=useState(0);
 useEffect(()=>{
  let live=true;
  rpc("nolto_my_benchmarks").then(result=>{
   if(!result?.best||!result.maxes||!Array.isArray(result.paces))throw new Error();
   if(live)set(result);
  }).catch(()=>{if(live)fail(true)});
  return ()=>{live=false};
 },[version]);
 if(error)return <div role="alert">기록을 불러오지 못했어요. <button type="button" onClick={()=>{fail(false);retry(v=>v+1)}}>다시 시도</button></div>;
 if(!data)return <p role="status">운동 기록을 불러오는 중…</p>;
 const {best,maxes,running}=data;
 const pace=Object.fromEntries(data.paces.map(r=>[r.machine,r]));
 const names=Object.fromEntries(CORE_LIFTS.map(l=>[l.id,l.name]));
 const lifts=[...new Set([...priority,...Object.keys(names)])].filter(id=>best[id]||maxes[id]);
 const empty=priority.filter(id=>!lifts.includes(id));
 const treadmill=pace["트레드밀"];
 const showTread=treadmill&&(!running||Number(running)!==Number(treadmill.seconds)||treadmill.source!=="tt");
 return <section className="bm" aria-label="내 운동 기록">
 <h3>주요 리프팅 <small>1RM 기준</small></h3>
 {lifts.map(id=>{
 const estimate=best[id],max=maxes[id];
 const current=max||estimate;
 return <div className="bm-row" key={id}><div>{names[id]}<small>{current.lift_date}</small></div>
 <div><strong>{max?.weight??estimate.estimate} kg</strong>
 <small>{max?.personal?"직접 입력":max?.basis==="measured"?"측정":"추정"} 1RM</small></div></div>
 })}
 {!lifts.length&&<p>1RM을 직접 입력하거나 수업에서 중량을 기록하면 여기에 표시돼요.</p>}
 {empty.length>0&&<details><summary>기록 대기 중인 종목 {empty.length}개</summary><p>{empty.map(id=>names[id]).join(" · ")}</p></details>}
 <LiftEntry maxes={maxes} onSaved={(id,value)=>set(old=>({...old,maxes:{...old.maxes,[id]:value}}))}/>
 <h3>기준 페이스 <small>TT · 훈련 보정</small></h3>
 {running>0&&<div className="bm-row"><div>러닝<small>30분 TT</small></div><strong>{time(running)} /km</strong></div>}
 {(!running||showTread)&&<div className="bm-row"><div>트레드밀<small>{treadmill&&treadmill.source!=="tt"?paceLabel(treadmill):"30분 TT"}</small></div><strong>{treadmill?time(treadmill.seconds)+" /km":"미기록"}</strong></div>}
 {erg.map(([name,distance,unit])=>{
 const r=pace[name],tt=r?.source==="tt";
 return <div className="bm-row" key={name}><div>{name}<small>{distance}{tt?" · "+time(r.seconds*4):""}</small></div>
 <div><strong>{r?time(r.seconds)+" /"+unit+"m":"미기록"}</strong>
 {r&&!tt&&<small>{paceLabel(r)}</small>}</div></div>
 })}
 <PaceStart available={[...erg.map(e=>e[0]),...(!running?["트레드밀"]:[])].filter(name=>!pace[name])} onSaved={paces=>set(old=>({...old,paces}))}/>
 <SweatPaceSettings initial={data.paces} onSaved={paces=>set(old=>({...old,paces}))}/>
 </section>
}
