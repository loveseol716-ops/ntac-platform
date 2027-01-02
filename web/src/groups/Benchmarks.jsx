import {useEffect,useState} from "react";
import {rpc} from "./api.js";
import {CORE_LIFTS} from "./coreLifts.js";
import "./Benchmarks.css";

const priority=["back_squat","hang_power_clean","deadlift","bench_press","clean_jerk","snatch"];
const erg=[["RowErg","2,000m",500],["SkiErg","2,000m",500],["BikeErg","4,000m",1000]];
function time(seconds){
 const t=Math.round(seconds);
 return Math.floor(t/60)+":"+String(t%60).padStart(2,"0");
}
export default function Benchmarks({onSettings}){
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
 <h3>주요 리프팅 <small>수업 최고 중량</small></h3>
 {lifts.map(id=>{
 const set=best[id],max=maxes[id];
 return <div className="bm-row" key={id}><div>{names[id]}<small>{set?.lift_date||max.lift_date}</small></div>
 <div>{set&&<strong>{set.weight} kg × {set.reps}회</strong>}
 {max&&<small>{max.basis==="measured"?"측정":"추정"} 1RM · {max.weight} kg{set&&" · "+max.lift_date}</small>}</div></div>
 })}
 {!lifts.length&&<p>수업을 완료하고 중량을 기록하면 여기에 표시돼요.</p>}
 {empty.length>0&&<details><summary>기록 대기 중인 종목 {empty.length}개</summary><p>{empty.map(id=>names[id]).join(" · ")}</p></details>}
 <h3>TT 페이스 <small>거리별 평균</small></h3>
 {running>0&&<div className="bm-row"><div>러닝<small>30분 TT</small></div><strong>{time(running)} /km</strong></div>}
 {(!running||showTread)&&<div className="bm-row"><div>트레드밀<small>{treadmill&&treadmill.source!=="tt"?"참고 페이스":"30분 TT"}</small></div><strong>{treadmill?time(treadmill.seconds)+" /km":"미기록"}</strong></div>}
 {erg.map(([name,distance,unit])=>{
 const r=pace[name],tt=r?.source==="tt";
 return <div className="bm-row" key={name}><div>{name}<small>{distance}{tt?" · "+time(r.seconds*4):""}</small></div>
 <div><strong>{r?time(r.seconds)+" /"+unit+"m":"미기록"}</strong>
 {r&&!tt&&<small>{r.source==="questionnaire"?"설문 추정":"참고 페이스"} · TT 미측정</small>}</div></div>
 })}
 <button type="button" onClick={onSettings}>그룹수업 TT 기록 입력·수정 ›</button>
 </section>
}
