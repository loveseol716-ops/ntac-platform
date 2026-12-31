import {AthleteBoard} from "./AthleteBoard.jsx";
import { useState, useEffect } from "react";
import { supabase } from "../lib/supabase.js";
import "./Season01.css";

async function get(name,params={}) {
  const {data,error}=await supabase.rpc("nolto_"+name,params);
  if(error) throw error;
  return data;
}
const hint="중량은 남/여 kg · ×2는 한 손 기준 · 첫 봉은 워밍업용입니다. 메인은 기록과 당일 RIR·기술을 우선하세요.";
function Scales({rows}){
  return <><div className="ns-scroll"><table><thead><tr>{["블록 · 항목","L1","L2","L3"].map(t=><th key={t}>{t}</th>)}</tr></thead>
    <tbody>{rows.map((s,i)=><tr key={i}><th>{s.block} · {s.label}<small>{s.kind==="g"?"짐네스틱":"근력·강도"}</small></th>{s.v.map((v,j)=><td key={j}>{v}</td>)}</tr>)}</tbody></table></div><small>{hint}</small></>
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
   if(action==="approve"&&!window.confirm(day+" 주차 4개 수업을 시간표에 일괄 공개할까요?"))return;
   lock(true);say("");
   try{
    const edits=w.items.map((r,j)=>({description:r.description,ops:r.ops,...(i===j?edit:{})}));
    const r=await get("season",{action,d:day,version:w.rev,edits:action==="edit"?edits:null});
    write(null); await refresh(); say(action==="edit"?"검토안 저장 완료":r.created+"개 시간표 공개 완료");onChange();
   }catch(e){say(e.message)}finally{lock(false)}
 }
 const [view,mode]=useState(0);
 const status=v=>v.approved?"공개 완료":v.queued?"승인 대기":"예약";
 const n=data?.weeks.findIndex(r=>r.ws===day)??0;
 const fmt=offset=>new Date(Date.parse(day)+offset*86400000).toISOString().slice(5,10).replace("-",".");
 return <section className="ns ns-desk">
 <div className="nd-head"><div><div className="nd-tag">NOLTO　/　2027 SEASON 01</div><div className="nd-title">주간 프로그램 검토</div></div>
 {x&&<div className="nd-date">{fmt(0)} – {fmt(6)}　<b>{status(w)}</b></div>}
 <button disabled={busy||!!edit} onClick={()=>refresh().catch(e=>say(e.message))}>새로고침</button></div>
 {msg&&<p role="status">{msg}</p>}
 {x&&<>
 <div className="nd-weeks">{data.weeks.map((v,j)=><button title={v.ws+" · "+status(v)} key={v.ws} disabled={busy||!!edit} aria-pressed={v.ws===day} onClick={()=>{pick(v.ws);say("")}}>W{String(j+1).padStart(2,"0")}</button>)}</div>
 <div className="nd-tabs">{w.items.map((r,j)=><button disabled={busy||!!edit} key={r.class_type_id} aria-pressed={i===j} onClick={()=>{tab(j);say("")}}>{r.title}</button>)}</div>
 <div className="nd-tools"><div>{["멤버 공개본","코치 운영","TV 스케일"].map((v,j)=><button key={j} disabled={!!edit} aria-pressed={j===view} onClick={()=>mode(j)}>{v}</button>)}</div>
 {!edit&&!w.approved&&<button disabled={busy} onClick={()=>write({description:x.description,ops:x.ops})}>편집</button>}</div>
 {edit?<><small>공개본은 영어 ATHLETE 형식으로 작성하세요. 블록 시간, 기록 방식과 페이스 표기는 유지하세요.</small>{["description","ops"].map(k=><label key={k}>{k==="ops"?"코치 전용 · 6인 운영":"ATHLETE WOD"}<textarea rows={k==="ops"?4:16} value={edit[k]} onChange={e=>write({...edit,[k]:e.target.value})}/></label>)}
 <button disabled={busy} onClick={()=>commit("edit")}>저장</button> <button disabled={busy} onClick={()=>write(null)}>취소</button></>:view===0?<AthleteBoard description={x.description} title={x.title}/>:view===1?<div className="nd-panel"><b>6인 운영 · {x.name}</b><p>{x.ops}</p>
 {x.movements?.[0]?.sets?.length>0&&<><b>메인 세트</b><p>{x.movements[0].sets.map((s,j)=>(j+1)+"세트　"+s.reps+"회 · RIR "+s.rir).join("\n")}</p></>}</div>:<div className="nd-panel"><b>개인별 TV 기준 · {x.name}</b><Scales rows={x.scales}/></div>}
 <div className="nd-foot"><span>{w.approved?"공개 완료":fmt(-2)+" 토요일 09:00 – "+fmt(-1)+" 일요일 23:59　·　윤관장 최종 승인"}</span>
 {data.canApprove&&w.queued&&!w.approved&&<button aria-pressed="true" disabled={!!edit||busy} onClick={()=>commit("approve")}>W{n+1} 수업 4개 승인 및 공개</button>}</div>
 </>}
 </section>
}
export function LevelSettings({labels=[],onSave}){
 const [p,set]=useState(null),[msg,say]=useState(""),[busy,lock]=useState(false);
 useEffect(()=>{get("profile").then(set).catch(e=>say(e.message))},[]);
 async function save(){
  lock(true);try{set(await get("profile",{settings:p}));await onSave?.();say("저장했습니다.")}catch(e){say(e.message)}finally{lock(false)}
 }
 const keys=[...new Set([...labels,...Object.keys(p?.overrides||{})])];
 return <details className="ns"><summary>내 운동 레벨 {p&&" · 근력 L"+p.strength+" / 짐네스틱 L"+p.gym}</summary>
 <small>L1 기초 · L2 표준 · L3 애슬릿. 수업 강도가 기초면 한 단계 낮추고, 도전을 골라도 기술 단계는 자동으로 올리지 않습니다.</small>
 {p&&<fieldset disabled={busy}><div className="ns-flex">{[["strength","근력·강도"],["gym","짐네스틱"],["ref","중량 기준"]].map(([k,t])=><label key={k}>{t} <select value={p[k]} onChange={e=>{say("");set({...p,[k]:k==="ref"?e.target.value:Number(e.target.value)})}}>{k==="ref"?["both","male","female"].map((v,j)=><option key={v} value={v}>{["남/여 모두","남","여"][j]}</option>):[1,2,3].map(v=><option key={v} value={v}>L{v}</option>)}</select></label>)}</div>
 {keys.length>0&&<details><summary>항목별 예외 · 같은 이름의 모든 수업에 적용</summary><div className="ns-flex">{keys.map(k=><label key={k}>{k} <select value={p.overrides[k]||0} onChange={e=>{const overrides={...p.overrides};if(+e.target.value)overrides[k]=+e.target.value;else delete overrides[k];set({...p,overrides});say("")}}>{[0,1,2,3].map(v=><option key={v} value={v}>{v?"L"+v:"기본"}</option>)}</select></label>)}</div></details>}
 <button onClick={save}>내 기준 저장</button></fieldset>}{msg&&<p role="status">{msg}</p>}</details>
}
export function SeasonGuide({cid,admin=false,difficulty}){
 const [g,set]=useState(null),[msg,say]=useState(""),[busy,lock]=useState(false);
 useEffect(()=>{let active=true;set(null);say("");get("guide",{cid}).then(r=>{if(active)set(r)}).catch(e=>{if(active)say(e.message)});return()=>{active=false}},[cid,difficulty]);
 async function update(cmd=null){lock(true);try{set(await get("guide",{cid,cmd}));say("")}catch(e){say(e.message)}finally{lock(false)}}
 if(!g)return msg?<small>{msg}</small>:null;
 return <section className="ns">{admin?<><b>6인 운영</b><p>{g.ops}</p>
 {<><b>{g.strength?"TV2":"TV1"} · {g.pin==="auto"?(g.anchor?"시작 시각 기준":"시간표 기준"):g.pin+" 고정"}</b><div className="ns-flex">{["auto","start","A","B","C"].map((v,j)=><button disabled={busy} key={v} onClick={()=>update(v)}>{["시간표 자동","지금 워밍업 시작","A 고정","B 고정","C 고정"][j]}</button>)}</div></>}
 <Scales rows={g.levels||[]}/></>:<LevelSettings labels={g.labels||[]} onSave={()=>update()}/>}{msg&&<p>{msg}</p>}</section>
}
