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
 {!edit&&!w.approved&&<button disabled={busy} onClick={()=>write({description:x.description,ops:x.ops,scales:x.scales,at:x.at,movements:x.movements,reviewed:false})}>수업·TV 함께 편집</button>}</div>
 {edit?<form onSubmit={e=>{e.preventDefault();if(!busy)commit("edit")}}><fieldset disabled={busy}>
 <small>멤버용 WOD는 영어로 작성하세요. 본문을 바꾸면 아래 TV 설정도 직접 맞춰 주세요.</small>
 {["description","ops"].map(k=><label key={k}>{k==="ops"?"코치 전용 · 6인 운영":"ATHLETE WOD"}<textarea required rows={k==="ops"?4:16} value={edit[k]} onChange={e=>write({...edit,[k]:e.target.value,reviewed:false})}/></label>)}
 <PrescriptionEditor edit={edit} change={patch=>write({...edit,...patch,reviewed:false})}/>
 <label className="nt-check"><input type="checkbox" required checked={edit.reviewed} onChange={e=>write({...edit,reviewed:e.target.checked})}/>본문과 TV의 동작, 세트, 시간, 레벨별 기준이 일치합니다.</label>
 {msg&&<p role="alert">{msg}</p>}
 <button type="submit" className="nt-save" disabled={!edit.reviewed}>수업과 TV 저장</button> <button type="button" onClick={()=>{write(null);say("")}}>취소</button></fieldset></form>:view===0?<AthleteBoard description={x.description} title={x.title}/>:view===1?<div className="nd-panel"><b>6인 운영 · {x.name}</b><p>{x.ops}</p>
 {x.movements?.[0]?.sets?.length>0&&<><b>메인 세트</b><p>{x.movements[0].sets.map((s,j)=>(j+1)+"세트　"+s.reps+"회 · RIR "+s.rir).join("\n")}</p></>}</div>:<div className="nd-panel"><b>개인별 TV 기준 · {x.name}</b><p>{x.at.map((v,j)=>"ABC"[j]+" 시작 "+v+"분").join("　")}</p><Scales rows={x.scales}/></div>}
 <div className="nd-foot"><span>{w.approved?"공개 완료":fmt(-2)+" 토요일 09:00 – "+fmt(-1)+" 일요일 23:59　·　윤관장 최종 승인"}</span>
 {data.canApprove&&w.queued&&!w.approved&&<button aria-pressed="true" disabled={!!edit||busy} onClick={()=>commit("approve")}>W{n+1} 수업 4개 승인 및 공개</button>}</div>
 </>}
 </section>
}
const lifts={
 back_squat:"Back Squat",front_squat:"Front Squat",bench_press:"Bench Press",deadlift:"Deadlift",pendlay_row:"Pendlay Row",
 overhead_press:"Overhead Press",push_press:"Push Press",push_jerk:"Push Jerk",power_clean:"Power Clean",hang_power_clean:"Hang Power Clean",clean_jerk:"Clean & Jerk",snatch:"Snatch",
 double_db_bp:"DB Bench Press", double_kb_dl:"KB Deadlift"
};
const replaceAt=(a,i,v)=>a.map((r,j)=>j===i?v:r);
function PrescriptionEditor({edit,change}){
 const {scales,at,movements}=edit;
 const m=movements?.[0];
 const main=patch=>change({movements:[{...m,...patch,...(patch.sets?{target_reps:patch.sets[0].reps}:{})}]});
 const blocks=["A","B","C"];
 return <>
 {m?.training_type==="strength"&&<section className="nd-panel">
 <strong>TV1 · 메인 추천 중량</strong>
 <small>이 종목의 개인 기록과 세트별 횟수·RIR로 계산합니다. 기록이 없으면 코치가 중량을 정합니다.</small>
 <div className="ns-flex">
 <label>기록을 불러올 종목<select value={m.exercise_id} onChange={e=>{
 const id=e.target.value;
 main({exercise_id:id,label:lifts[id],load_basis:id.startsWith("double_")?"each":"total",record_use:"log_only"});
 }}>{Object.entries(lifts).map(([id,t])=><option key={id} value={id}>{t}</option>)}</select></label>
 <label>TV 표시명<input required maxLength={48} value={m.label} onChange={e=>main({label:e.target.value})}/></label>
 <label>오늘 기록 활용<select value={m.record_use} onChange={e=>main({record_use:e.target.value})}><option value="log_only">기록만 저장</option><option value="strength_estimate">다음 중량 추정에 사용</option></select></label></div>
 <div className="nt-sets">{m.sets.map((s,i)=><div key={i}><b>{i+1}세트</b>{["reps","rir"].map(k=><label key={k}>{k==="reps"?"횟수":"RIR"}<input type="number" required min={k==="reps"?1:0} max={k==="reps"?30:5} step={k==="reps"?1:0.5} value={s[k]} onChange={e=>main({sets:replaceAt(m.sets,i,{...s,[k]:e.target.value===""?"":+e.target.value})})}/></label>)}</div>)}</div>
 <div className="ns-flex"><button type="button" disabled={m.sets.length>=12} onClick={()=>main({sets:[...m.sets,m.sets.at(-1)]})}>+ 세트 추가</button>
 <button type="button" disabled={m.sets.length<=1} onClick={()=>main({sets:m.sets.slice(0,-1)})}>마지막 세트 삭제</button></div>
 {m.sets.some(s=>+s.reps + +s.rir>15)&&<p>횟수와 RIR의 합이 15를 넘는 세트는 코치 확인이 필요합니다.</p>}
 </section>}
 <section className="nd-panel"><strong>{m?.training_type==="strength"?"TV2":"TV1"} · 블록별 동작과 중량</strong>
 <small>수업 시작 후 경과 시간(분)입니다. 전환 시간까지 포함하세요. 0.5분은 30초입니다.</small>
 <div className="ns-flex">{blocks.map((b,i)=><label key={b}>{b} 시작<input type="number" required min={0} max={60} step="any" value={at[i]} onChange={e=>change({at:replaceAt(at,i,e.target.value===""?"":+e.target.value)})}/></label>)}</div>
 <small>남/여 중량은 20/15처럼 입력하세요. 같은 항목명에는 멤버가 저장한 개별 레벨이 적용됩니다.</small>
 {scales.map((s,i)=>{
 const row=patch=>change({scales:replaceAt(scales,i,{...s,...patch})});
 return <div key={i} className="nt-scale">
 <label>블록<select value={s.block} onChange={e=>row({block:e.target.value})}>{blocks.map(b=><option key={b}>{b}</option>)}</select></label>
 <label>기준<select value={s.kind} onChange={e=>row({kind:e.target.value})}><option value="s">근력</option><option value="g">짐네스틱</option></select></label>
 <label>항목<input required maxLength={24} value={s.label} onChange={e=>row({label:e.target.value})}/></label>
 {s.v.map((v,j)=><label key={j}>L{j+1}<input required maxLength={32} value={v} onChange={e=>row({v:replaceAt(s.v,j,e.target.value)})}/></label>)}
 <button type="button" onClick={()=>change({scales:scales.filter((_,j)=>i!==j)})}>삭제</button></div>
 })}
 <button type="button" disabled={scales.length>=24} onClick={()=>change({scales:[...scales,{block:"A",kind:"s",label:"",v:["","",""]}]})}>+ TV 항목 추가</button>
 <details><summary>TV 기준 미리보기</summary><Scales rows={scales}/></details></section>
 </>;
}

const questions=[
 ["strength","바벨 운동을 할 때 어느 정도 도움이 필요한가요?",["기본 자세부터 배우고 있어요","코치가 중량을 정해 주면 자세를 유지해요","목표 횟수와 RIR에 맞춰 직접 중량을 조절해요"]],
 ["gym","맨몸 운동을 반복할 때 보통 어느 정도 보조가 필요한가요?",["높이를 낮추거나 지지대가 필요해요","밴드나 부분 동작으로 반복해요","보조 없이 전체 범위로 반복해요"]],
 ["ref","TV에 어떤 중량을 표시할까요?",["남·여 모두","남성 기준","여성 기준"]]
];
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
 const value=key==="ref"?["both","male","female"][i]:i+1;
 return <button type="button" key={answer} aria-pressed={p[key]===value} onClick={()=>{set({...p,[key]:value});say("")}}>{key!=="ref"&&<span>L{i+1}　</span>}{answer}</button>
 })}</div></div>)}
 <small>수업에서 ‘기초’를 고르면 한 단계 낮춰요. ‘도전’을 골라도 기술 레벨은 유지해요.</small>
 <details><summary>당기기 · 월워크 · 머슬업 따로 설정</summary>
 <small>잘하는 동작과 연습 중인 동작을 따로 선택하세요. 같은 이름의 TV 항목에만 적용돼요.</small>
 {skills.map(([key,title,answers])=><div key={key} className="nt-q"><b>{title}</b><div>{answers.map((answer,i)=><button key={answer} type="button" aria-pressed={Number(p.overrides?.[key])===i+1} onClick={()=>{set({...p,overrides:{...p.overrides,[key]:i+1}});say("")}}>{answer}</button>)}</div>
 {p.overrides?.[key]?<button type="button" onClick={()=>{const overrides={...p.overrides};delete overrides[key];set({...p,overrides});say("")}}>기본 레벨로 되돌리기</button>:<small>기본 L{p.gym} 적용 중</small>}</div>)}
 </details>
 {keys.length>0&&<details><summary>동작별로 다르게 설정하기 · 같은 이름의 수업 항목에 적용</summary><div className="ns-flex">{keys.map(k=><label key={k}>{k} <select value={p.overrides[k]||0} onChange={e=>{const overrides={...p.overrides};if(+e.target.value)overrides[k]=+e.target.value;else delete overrides[k];set({...p,overrides});say("")}}>{[0,1,2,3].map(v=><option key={v} value={v}>{v?"L"+v:"기본"}</option>)}</select></label>)}</div></details>}
 <button className="nt-save" type="button" onClick={save}>내 기준 저장</button></fieldset>}{msg&&<p role="status">{msg}</p>}</details>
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
