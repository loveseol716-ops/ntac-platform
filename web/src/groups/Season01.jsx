import {stepBox,boxPair,boxValue,sections,joinSections,signature,loads,matches,linkedScales,stockRow,stockDescription,equipment,nearestLoad,editLevel,ratioValues,changes,validate} from "./weekEdit.js";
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
const hint="중량은 남/여 순서로 표시합니다. ×2는 한 손 기준이며 첫 봉은 웜업용입니다.";
function Scales({rows}){
  return <><div className="ns-scroll"><table><thead><tr>{["구간 · 동작","L1","L2","L3"].map(t=><th key={t}>{t}</th>)}</tr></thead>
    <tbody>{rows.map((s,i)=><tr key={i}><th>{s.block} · {scaleLabel(s.label)}<small>{s.kind==="g"?"짐네스틱":scaleLabel(s.label)==="Box"&&s.v.every(v=>v===s.v[0])?"남/여":"근력"}</small></th>{s.v.map((v,j)=><td key={j} data-level={"L"+(j+1)}>{scaleValue(v)}</td>)}</tr>)}</tbody></table></div><small>{hint}</small></>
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
 async function commit(action,draft){
   const bomb=w.items.find(r=>r.class_type_id==="bomb_strength");
   const note=bomb?.movements?.[0]?.exercise_id==="clean_jerk" ? trainingNote(bomb.complex_load):"";
   if(action==="approve"&&!window.confirm(day+" 주간 수업 4개를 공개할까요?"+(note?"\\nBomb Strength · "+note:"")))return;
   lock(true);say("");
   try{
    const edits=w.items.map((r,j)=>({description:r.description,ops:r.ops,...(i===j?draft:{})}));
    const r=await get("season",{action,d:day,version:w.rev,edits:action==="edit"?edits:null});
    write(null);confirmWeek(false); await refresh(); say(action==="edit"?"수업과 TV 초안을 저장했습니다. 주간 승인 전까지 회원에게 공개되지 않습니다.":r.created+"개 수업을 공개했습니다.");onChange?.();
   }catch(e){say(e.message)}finally{lock(false)}
 }
 const [confirming,confirmWeek]=useState(false);
 const [view,mode]=useState(0);
 const status=v=>v.approved?"공개 완료":v.queued?"승인 대기":"승인 예정";
 const n=data?.weeks.findIndex(r=>r.ws===day)??0;
 const start=item=>{say("");confirmWeek(false);write({description:item.description,ops:item.ops,scales:item.scales.map(r=>({...r,_basis:r.v})),at:item.at,movements:item.movements,...(item.complex_load?.pct?{complex_pct:item.complex_load.pct}:{}),reviewed:false})};
 const fmt=offset=>new Date(Date.parse(day)+offset*86400000).toISOString().slice(5,10).replace("-",".");
 return <section className="ns ns-desk">
 <div className="nd-head"><div><div className="nd-tag">NOLTO　/　2027 SEASON 01</div><div className="nd-title">주간 프로그램 검토</div></div>
 {x&&<div className="nd-date">{fmt(0)} – {fmt(6)}　<b>{status(w)}</b></div>}
 <button disabled={busy||!!edit} onClick={()=>refresh().catch(e=>say(e.message))}>새로고침</button></div>
 {w&&!edit&&<div className="we-approval"><div className="we-tools">
 <span>{w.approved?"회원에게 공개된 주간 프로그램":fmt(-2)+" 토 09시 ~ "+fmt(-1)+" 일 23:59 · 네 수업 일괄 공개"}</span>
 {data.canApprove&&w.queued&&!w.approved&&<button disabled={busy} aria-expanded={confirming} onClick={()=>confirmWeek(!confirming)}>{confirming?"검토 닫기":"주간 승인 검토"}</button>}</div>
 {confirming&&!w.approved&&<>
 {w.items.map((item,j)=><details key={item.class_type_id}>
 <summary>{item.title} · {item.name}</summary>
 <div className="we-pair"><AthleteBoard title={item.title} description={item.description}/><div className="we-side">
 <strong>TV 전환 · {item.at.map((v,k)=>"ABC"[k]+" "+v+"분").join(" / ")}</strong>
 {item.movements[0]?.sets?.length>0&&<p>{item.movements[0].label} · {item.movements[0].sets.length}세트</p>}
 {item.movements[0]?.exercise_id==="clean_jerk"&&<p>{trainingNote(item.complex_load)}</p>}
 <Scales rows={item.scales}/></div></div>
 <button disabled={busy} onClick={()=>{confirmWeek(false);tab(j);start(item)}}>이 수업 수정</button></details>)}
 <button className="nt-save" disabled={busy} onClick={()=>commit("approve")}>W{n+1} 수업 4개 승인 및 공개</button></>}
 </div>}
 {msg&&<p role="status">{msg}</p>}
 {x&&<>
 <div className="nd-weeks">{data.weeks.map((v,j)=><button title={v.ws+" · "+status(v)} key={v.ws} disabled={busy||!!edit} aria-pressed={v.ws===day} onClick={()=>{pick(v.ws);confirmWeek(false);say("")}}>W{String(j+1).padStart(2,"0")}</button>)}</div>
 <div className="nd-tabs">{w.items.map((r,j)=><button disabled={busy||!!edit} key={r.class_type_id} aria-pressed={i===j} onClick={()=>{tab(j);say("")}}>{r.title}</button>)}</div>
 <div className="nd-tools"><div>{["회원 화면","코치 메모","TV 미리보기"].map((v,j)=><button key={j} disabled={!!edit} aria-pressed={j===view} onClick={()=>mode(j)}>{v}</button>)}</div>
 {!edit&&!w.approved&&<button disabled={busy} className="we-edit" onClick={()=>start(x)}>수업·TV 함께 수정</button>}</div>
 {!edit&&x.complex_load&&x.movements?.[0]?.exercise_id==="clean_jerk"&&<p>{trainingNote(x.complex_load)}</p>}
 {edit?<ClassEditor x={x} edit={edit} write={write} weeks={data.weeks} inventory={data.inventory} busy={busy} msg={msg} save={draft=>commit("edit",draft)} cancel={()=>{if(!changes(x,edit).length||window.confirm("수정한 내용을 버릴까요?")){write(null);say("")}}}/>:view===0?<AthleteBoard description={x.description} title={x.title}/>:view===1?<div className="nd-panel"><b>코치 메모 · {x.name}</b><p>{coachNotes(x.ops)}</p>
 {x.movements?.[0]?.sets?.length>0&&<><b>메인 세트</b><p>{x.movements[0].sets.map((s,j)=>"Set "+(j+1)+"　"+s.reps+" reps · RIR "+s.rir).join("\n")}</p></>}</div>:<div className="nd-panel"><b>레벨별 TV 안내 · {x.name}</b><p>{x.at.map((v,j)=>"ABC"[j]+" · "+v+" min").join("　")}</p><Scales rows={x.scales}/></div>}

 </>}
 </section>
}
const lifts={
 back_squat:"Back Squat",front_squat:"Front Squat",bench_press:"Bench Press",deadlift:"Deadlift",pendlay_row:"Pendlay Row",
 overhead_press:"Overhead Press",push_press:"Push Press",push_jerk:"Push Jerk",power_clean:"Power Clean",hang_power_clean:"Hang Power Clean",clean_jerk:"Clean & Jerk",snatch:"Snatch",
 double_db_bp:"DB Bench Press", double_kb_dl:"KB Deadlift"
};
const replaceAt=(a,i,v)=>a.map((r,j)=>j===i?v:r);
function MainEditor({edit,change,rule}){
 const {movements}=edit;
 const m=movements?.[0];
 const main=patch=>change({movements:[{...m,...patch,...(patch.sets?{target_reps:patch.sets[0].reps}:{})}]});
 const complex=rule&&m?.exercise_id==="clean_jerk";

 return <>
 {m?.training_type==="strength"&&<section className="nd-panel">
 <strong>TV 1 · 메인 중량</strong>
 {!complex&&<small>운동 기록과 횟수, RIR로 추천합니다.</small>}
 <div className="ns-flex">
 <label>기록 기준 종목<select value={m.exercise_id} onChange={e=>{
 const id=e.target.value;
 main({exercise_id:id,label:lifts[id],load_basis:id.startsWith("double_")?"each":"total",record_use:id==="clean_jerk"&&rule?.mode==="test"?"strength_estimate":"log_only"});
 }}>{Object.entries(lifts).map(([id,t])=><option key={id} value={id}>{t}</option>)}</select></label>
 <label>TV 표시명<input required maxLength={48} value={m.label} onChange={e=>main({label:e.target.value})}/></label>
 {!complex&&<label>기록 사용<select value={m.record_use} onChange={e=>main({record_use:e.target.value})}><option value="log_only">기록만 저장</option><option value="strength_estimate">다음 중량 추정</option></select></label>}</div>
 <div className="nt-sets">{m.sets.map((s,i)=><div key={i}><b>Set {i+1}</b>{["reps","rir"].map(k=><label key={k}>{k==="reps"?"횟수":"RIR"}<input type="number" required min={k==="reps"?1:0} max={k==="reps"?30:5} step={k==="reps"?1:0.5} value={s[k]} onChange={e=>main({sets:replaceAt(m.sets,i,{...s,[k]:e.target.value===""?"":+e.target.value})})}/></label>)}</div>)}</div>
 <div className="ns-flex"><button type="button" disabled={m.sets.length>=12} onClick={()=>main({sets:[...m.sets,m.sets.at(-1)]})}>+ 세트 추가</button>
 <button type="button" disabled={m.sets.length<=1} onClick={()=>main({sets:m.sets.slice(0,-1)})}>마지막 세트 삭제</button></div>
 {m.sets.some(s=>+s.reps + +s.rir>15)&&<p>횟수와 RIR 합이 15를 넘으면 코치와 확인하세요.</p>}
 </section>}
 </>;
}
function ClassEditor({x,edit,write,busy,msg,save,cancel,weeks,inventory={}}){
 const [key,select]=useState("A"),[review,preview]=useState(false),[error,warn]=useState("");
 const parts=sections(edit.description);
 const part=parts.find(p=>p.key===key);
 const index="ABC".indexOf(key),block=index>=0;
 const linkedRows=linkedScales(x,edit);
 const gear=linkedRows.map(r=>inventory[equipment(r.label,parts.find(p=>p.key===r.block)?.body)]);
 const scales=linkedRows.map((r,i)=>stockRow(r,gear[i]));
 const draft={...edit,scales,description:stockDescription(edit.description,inventory,x.scales,scales)};
 const diff=changes(x,draft);
 const omitted=parts.flatMap(part=>loads(part.body).filter(v=>!scales.some(s=>s.block===part.key&&matches([v],s.label).length)).map(v=>part.key+" · "+v.label));
 const removed=sections(x.description).flatMap(part=>loads(part.body).filter(v=>scales.some(s=>s.block===part.key&&matches([v],s.label).length)&&!loads(parts.find(b=>b.key===part.key)?.body||"").some(cur=>cur.key===v.key)).map(v=>part.key+" · "+v.label));
 const main=edit.movements.find(m=>m.training_type==="strength");
 const change=patch=>{write({...edit,...patch,reviewed:false});warn("");preview(false)};
 const patchSection=(update,extra={})=>change({description:joinSections(parts.map(p=>p.key===key?{...p,...update}:p)),...extra});
 const pool=[...new Map(weeks.flatMap(w=>w.items.flatMap(item=>item.scales)).map(s=>[signature(s),s])).values()];
 const presets=pool.filter(s=>!scales.some(r=>r.block===key&&signature(r)===signature(s)));
 const updateRow=(i,patch)=>change({scales:replaceAt(edit.scales,i,{...edit.scales[i],...patch})});
 const add=s=>change({scales:[...edit.scales,{...s,block:key,_basis:s.v}]});
 const updateText=body=>{
  body=body.replace(/\n[ \t]*\n+/g,"\n").replace(/^\n/,"");
  const extra={};
  if(key==="A"&&main&&body!==part.body){
   const match=body.match(/^(\d+) (Deadlifts?|Bench Press(?:es)?|Back Squats?|Front Squats?|Push Press(?:es)?|Overhead Press(?:es)?)\s*(?:@.*)?$/im);
   const id=match&&Object.keys(lifts).find(k=>[lifts[k],lifts[k]+"s",lifts[k]+"es"].some(v=>v.toLowerCase()===match[2].toLowerCase()));
   const count=body.match(/^Every [^\n×]+×\s*(\d+)\b/im)?.[1];
   if(id&&match[1]>0&&match[1]<=30&&body.split("\n").filter(l=>/^\d/.test(l)).length===1){
    const sets=main.sets.map(s=>({...s,reps:+match[1]}));
    if(+count>0&&+count<=12)while(sets.length<+count)sets.push({...sets.at(-1)});
    if(+count>0&&+count<=12)sets.length=+count;
    extra.movements=[{...main,label:lifts[id],exercise_id:id,load_basis:"total",target_reps:+match[1],sets}];
    if(id!==main.exercise_id)extra.scales=edit.scales.map(s=>s.block==="A"&&scaleLabel(s.label)===main.label?{...s,label:pool.find(r=>scaleLabel(r.label)===lifts[id])?.label||lifts[id]}:s);
   }
  }
  patchSection({body},extra);
 };
 const check=()=>{
  const invalidPair=linkedRows.find(r=>r.kind==="s"&&r._basis&&/^\d+(?:\.\d+)?\/\d+(?:\.\d+)?$/.test(r._basis[2])&&/^[\d.\s/kg]+$/i.test(r.v[2])&&!/^\d+(?:\.\d+)?\s*\/\s*\d+(?:\.\d+)?(?:\s*kg)?$/i.test(r.v[2].trim()));
  if(invalidPair){warn(invalidPair.block+" 구간 "+scaleLabel(invalidPair.label)+" L3에 남/여 중량을 모두 입력하세요. 예: 24/16");return}
  const issue=validate(draft);
  if(issue){warn(issue);return}
  warn("");preview(true);
 };
 const time=part?.header.match(/(\d+):([0-5]\d)$/);
 const updateTime=v=>{
  if(v===""||+v<=0||+v>60||!Number.isInteger(+v*2))return;
  const delta=+v-Number(time[1])-Number(time[2])/60;
  const header=part.header.replace(/\d+:[0-5]\d$/,String(Math.floor(v)).padStart(2,"0")+(+v%1?":30":":00"));
  patchSection({header},{at:edit.at.map((start,i)=>i>index&&start!==""?+(start+delta).toFixed(3):start)});
 };
 const choices=parts.slice(1).map(p=>p.key);
 const names={"WARM-UP":"웜업",PACE:"페이스",NOTES:"안내",ops:"코치 메모"};
 const inputs=loads(part?.body||"");
 const missing=inputs.filter(v=>!scales.some(s=>s.block===key&&matches([v],s.label).length));
 const selected=scales.map((s,i)=>({s,i})).filter(({s})=>s.block===key);
 return <form className="week-edit" onSubmit={e=>{e.preventDefault();if(!busy&&review)save({...draft,reviewed:true});else if(!busy)check()}}>
 <fieldset disabled={busy}>
 {review?<div className="we-review">
 <strong>저장 전 확인 · {x.title}</strong>
 <p>{diff.join("  ·  ")||"변경된 내용이 없습니다."}</p>
 {parts.filter((p,i)=>"ABC".includes(p.key)&&p.body!==sections(x.description)[i]?.body).map(p=><div className="we-notice" key={p.key}>{p.key} 운동표가 바뀌었습니다. 아래 TV 동작과 레벨별 값을 확인하세요.</div>)}
 {omitted.length>0&&<p>TV와 이름이 다른 운동표 항목 · {omitted.join(", ")}</p>}
 {removed.length>0&&<p>운동표에서 빠졌지만 TV에 남은 항목 · {removed.join(", ")}</p>}
 <div className="we-pair"><AthleteBoard description={draft.description} title={x.title}/>
 <div className="we-side"><strong>TV 표시 내용</strong>
 <p>{draft.at.map((v,i)=>"ABC"[i]+" "+v+"분").join(" · ")}</p>
 {main&&<p>{main.label} · {main.sets.length}세트<br/>{main.sets.map(s=>s.reps+"회 / RIR "+s.rir).join(" · ")}</p>}
 {x.complex_load&&main?.exercise_id==="clean_jerk"&&<p>{trainingNote({...x.complex_load,pct:draft.complex_pct})}</p>}
 <Scales rows={scales}/><p>{coachNotes(edit.ops)}</p></div></div>
 </div>:<>
 <div className="we-nav">{[...choices,"ops"].map(k=><button type="button" key={k} aria-pressed={key===k} onClick={()=>{select(k);warn("")}}>{names[k]||k}</button>)}</div>
 {key==="ops"?<label>코치 메모<textarea rows={6} value={coachNotes(edit.ops)} onChange={e=>change({ops:e.target.value})}/></label>:part&&<>
 <div className="we-pair">
 <div className="we-side">
 <strong>{part.header}</strong>
 {time&&(block||key==="WARM-UP")&&<label>구간 길이 · 분<select value={Number(time[1])+Number(time[2])/60} onChange={e=>updateTime(e.target.value)}>{Array.from({length:120},(_,i)=><option key={i} value={(i+1)/2}>{(i+1)/2}</option>)}</select><small>이후 구간의 TV 시작 시간도 함께 이동합니다.</small></label>}
 <label>{key==="PACE"?"TV 페이스 기준":"회원용 운동표 · 영어"}<textarea aria-label={key+" 운동표"} rows={Math.max(5,part.body.split("\n").length+1)} value={part.body} onChange={e=>updateText(e.target.value)}/></label>
 {key==="PACE"&&<small>입력한 기준이 개인 TT에 적용됩니다. 예시 Row / Ski @+15~+22s</small>}
 {block&&<label>TV 전환 시점 · 수업 시작 후 (분)<input type="number" min="0" max="60" step="any" value={edit.at[index]} onChange={e=>change({at:replaceAt(edit.at,index,e.target.value===""?"":+e.target.value)})}/></label>}
 {key==="A"&&main&&<><div className="we-notice">TV 1 · {main.label} · {main.sets.length}세트 · {main.sets.map(s=>s.reps).join("/") }회</div>
 <small>단일 리프트의 횟수와 종목을 인식하면 추천 기준도 바뀝니다. 콤플렉스와 세트별 RIR는 직접 확인하세요.</small>
 <details><summary>추천 중량 · 종목 및 세트 수정</summary>
 <MainEditor rule={x.complex_load} edit={edit} change={change}/>
 </details>
 {x.complex_load&&main.exercise_id==="clean_jerk"&&<section className="nd-panel">
 <b>{trainingNote({...x.complex_load,pct:edit.complex_pct})}</b>
 {x.complex_load.mode!=="test"&&<label>훈련 중량 비율 (%)<input type="number" required min="1" max="150" step="0.5" value={edit.complex_pct} onChange={e=>change({complex_pct:e.target.value===""?"":Number(e.target.value)})}/></label>}</section>}
 </>}
 </div>
 {block&&<div className="we-side">
 <strong>TV {main?2:1} · {key} 구간 레벨별 안내</strong>
 <small>운동표의 Load 항목과 기존 L3 값이 같으면 함께 바뀝니다. L3 중량을 바꾸면 L1·L2도 남녀별 기존 비율로 계산합니다. 덤벨·케틀벨은 보유한 중량 중 가장 가까운 값으로 맞추고, 차이가 같으면 가벼운 쪽을 씁니다.</small>
 {selected.map(({s,i})=>{
 const raw=edit.scales[i],linked=linkedRows[i]!==raw;
 const ratio=raw.kind==="s"&&raw._basis&&s.v[2]!==raw._basis[2]&&ratioValues(raw._basis,s.v[2]);
 const manual=raw._manual?.some(Boolean);
 const match=matches(inputs,s.label);
 const weights=gear[i];
 const shown=s.v.map((v,j)=>(j===2&&!linked)||raw._manual?.[j]?linkedRows[i].v[j]:v);
 const row=patch=>updateRow(i,patch);
 const paired=stepBox(s,part.body);
 const heights=boxPair(s.v[2]);
 const setHeight=(j,v)=>{
   if(!/^\d{0,3}$/.test(v))return;
   const value=boxValue(replaceAt(heights,j,v));
   const printed=value==="코치 확인"?"(ask coach)":value;
   const body=part.body.replace(/^Load\s*•.*$/gmi,line=>line.replace(/\bBox (?:[\d/]+\s*cm|\(ask coach\))/gi,"Box "+printed));
   patchSection({body},{scales:replaceAt(edit.scales,i,{...raw,v:Array(3).fill(value)})});
 };
 return <div key={i} className="we-row">
 <div className="we-two"><label>TV 항목<input aria-label={key+" TV 항목 "+(i+1)} required maxLength={24} value={scaleLabel(s.label)} onChange={e=>row({label:e.target.value})}/></label>
 {paired?<strong>스텝오버 · 남녀 기준</strong>:<label>레벨 기준<select value={s.kind} onChange={e=>row({kind:e.target.value})}><option value="s">근력</option><option value="g">짐네스틱</option></select></label>}</div>
 {paired?<><div className="we-two">{["남성","여성"].map((name,j)=><label key={name}>{name} 높이 (cm)<input inputMode="numeric" placeholder="코치 확인" value={heights[j]} onChange={e=>setHeight(j,e.target.value)}/></label>)}</div><small>모든 레벨에 동일 적용 · 두 칸을 모두 비우면 코치 확인으로 표시됩니다.</small></>:<>
 <div className="we-three">{shown.map((v,j)=><label key={j}>L{j+1}<input aria-label={scaleLabel(s.label)+" L"+(j+1)} required maxLength={32} value={scaleValue(v)} onChange={e=>row(editLevel(raw,j,e.target.value))} onBlur={()=>{if(weights&&!linked&&v!==s.v[j])row(editLevel(raw,j,nearestLoad(v,weights)))}}/></label>)}</div>
 {weights&&<small>보유 중량 · {weights.join(" / ")} kg</small>}
 {weights&&shown.some((v,j)=>v!==s.v[j])&&<small className="we-auto">적용 중량 · {s.v.map((v,j)=>"L"+(j+1)+" "+scaleValue(v)).join("　")}</small>}
 {ratio&&ratio.map((value,j)=>value!==null&&!raw._manual?.[j]&&s.v[j]!==raw._basis[j]&&<small key={j} className="we-auto">L{j+1} 자동 계산 · {raw._basis[j]} → {s.v[j]} kg</small>)}
 {manual&&raw._basis&&ratioValues(raw._basis,s.v[2])&&<button type="button" onClick={()=>row({_manual:[],v:raw.v.map((v,j)=>j<2&&ratioValues(raw._basis,s.v[2])[j]!=null?raw._basis[j]:v)})}>기존 비율로 다시 계산</button>}
 {linked&&<small className="we-auto">운동표와 연동 · L3 {edit.scales[i].v[2]} → {s.v[2]}</small>}
 {match.length===1&&nearestLoad(match[0].value,weights)!==s.v[2]&&<button type="button" onClick={()=>row(editLevel(raw,2,match[0].value))}>운동표의 {match[0].value}을 L3에 적용</button>}</>}
 <div className="we-tools"><select className="we-block" aria-label={scaleLabel(s.label)+" 구간"} value={key} onChange={e=>row({block:e.target.value})}>{choices.filter(c=>["A","B","C"].includes(c)).map(b=><option key={b} value={b}>{b} 구간</option>)}</select><select aria-label={scaleLabel(s.label)+" 교체"} value="" onChange={e=>row({...presets[+e.target.value],block:key,_basis:presets[+e.target.value].v,_manual:[]})}><option value="" disabled>다른 동작 불러오기</option>{presets.map((r,j)=><option key={j} value={j}>{scaleLabel(r.label)} · {r.v.map(scaleValue).join(" / ")}</option>)}</select>
 <button type="button" onClick={()=>change({scales:edit.scales.filter((_,j)=>i!==j)})}>삭제</button></div>
 </div>})}
 {!selected.length&&<p>이 구간에 등록된 TV 항목이 없습니다.</p>}
 {missing.map((v,j)=><button key={j} type="button" disabled={scales.length>=24} onClick={()=>add({kind:"s",label:v.label,v:["","",v.value]})}>+ {v.label} · {v.value} 추가</button>)}
 <div className="we-tools"><select aria-label="기존 TV 설정 추가" disabled={scales.length>=24} value="" onChange={e=>add(presets[+e.target.value])}><option value="" disabled>기존 레벨 설정 불러오기</option>{presets.map((r,j)=><option key={j} value={j}>{scaleLabel(r.label)} · {r.v.map(scaleValue).join(" / ")}</option>)}</select>
 <button type="button" disabled={scales.length>=24} onClick={()=>add({kind:"s",label:"",v:["","",""]})}>+ 직접 추가</button></div>
 </div>}
 </div>
 </>}
 </>}
 {(error||msg)&&<p role="alert">{error||msg}</p>}
 <div className="we-actions">
 <button type="button" onClick={()=>review?preview(false):cancel()}>{review?"계속 수정":"취소"}</button>
 <button key={String(review)} className="nt-save" type={review?"submit":"button"} disabled={!diff.length} onClick={review?undefined:check}>{review?"수업·TV 초안 저장":"변경 내용 확인"}</button>
 </div><small>초안은 관리자만 볼 수 있습니다. 주간 승인 후 네 수업이 함께 공개됩니다.</small>
 </fieldset></form>
}
const questions=[
 ["strength","바벨 운동을 할 때 어느 정도 도움이 필요한가요?",["기본 자세부터 배우고 있어요","코치가 중량을 정해 주면 자세를 유지해요","목표 횟수와 남은 힘에 맞춰 직접 중량을 조절해요"]],
 ["gym","맨몸 운동을 반복할 때 보통 어느 정도 보조가 필요한가요?",["높이를 낮추거나 지지대가 필요해요","밴드나 부분 동작으로 반복해요","보조 없이 전체 범위로 반복해요"]],
 ["ref","TV에 중량과 스텝오버 높이를 어떤 기준으로 표시할까요?",["남·여 모두","남성 기준","여성 기준"]]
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
 <div style={{position:"sticky",top:0,zIndex:3,background:"#182320",padding:"12px",borderRadius:12}}>
   <b>{g.strength?"TV1 · TV2":"TV1"} · {g.pin==="auto"||!g.pin?(g.anchor?"웜업 시작 기준 자동 전환":"시간표 기준 자동 전환"):g.pin+" 구간 고정"}</b>
   <div style={{display:"flex",gap:6,marginTop:8}}>
    {["A","B","C"].map(v=><button style={{flex:1,minHeight:46,background:g.pin===v?"#d8f589":"#28443b",color:g.pin===v?"#10251c":"#fff"}} aria-pressed={g.pin===v} disabled={busy} key={v} onClick={()=>update(v)}>{v} 고정</button>)}
   </div>
   <div className="ns-flex" style={{marginTop:6}}>
     <button disabled={busy} onClick={()=>update("auto")}>시간표로 복귀</button>
     <button disabled={busy} onClick={()=>update("start")}>지금부터 웜업</button>
   </div>
 </div>
 <Scales rows={g.levels||[]}/></>:null}{msg&&<p>{msg}</p>}</section>
}
