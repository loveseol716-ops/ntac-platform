import {useEffect,useState} from "react";
import {rpc} from "./api.js";
import {seoulDate} from "./model.js";
import Benchmarks from "./Benchmarks.jsx";
import {AdminSweatThresholdSettings} from "./SweatPace.jsx";
import MemberTrainingHistory from "./MemberTrainingHistory.jsx";
import {summarize,trend,elapsed} from "./sweatSummary.js";

function Consent({refresh}){
 const [prefs,set]=useState(null),[max,input]=useState(""),[error,fail]=useState(""),[busy,lock]=useState(false);
 useEffect(()=>{let active=true;rpc("sweat_preferences").then(p=>{if(active){set(p);input(p.maximum??"")}}).catch(e=>{if(active)fail(e.message)});return()=>{active=false}},[]);
 async function save(opt){
  if(!opt&&!window.confirm("저장된 심박 리포트를 모두 삭제하고 앞으로 저장을 중지할까요?"))return;
  lock(true);fail("");
  try{set(await rpc("sweat_preferences",{opt,max_hr:opt&&max!==""?Number(max):null}));refresh()}
  catch(e){fail(e.message)}finally{lock(false)}
 }
 return <details className="g-panel"><summary>심박 리포트 저장 · {prefs?.enabled?"사용 중":"꺼짐"}</summary>
 <p>동의하면 참여 중인 스웻 수업의 심박을 약 5초 간격으로 NTAC 서버에 저장합니다. 본인과 관리자가 볼 수 있으며 저장을 해제하면 이전 기록도 삭제됩니다. TV 연결과 별도입니다.</p>
 <label>최대심박 BPM (선택)<input type="number" min="1" max="255" value={max} onChange={e=>input(e.target.value)}/></label>
 <button disabled={busy||!prefs||(max!==""&&(!Number.isInteger(+max)||+max<1||+max>255))} onClick={()=>save(true)}>{prefs?.enabled?"최대심박 저장":"동의하고 저장 시작"}</button>
 {prefs?.enabled&&<button disabled={busy} onClick={()=>save(false)}>저장 해제 및 기록 삭제</button>}
 {error&&<p role="alert">{error}</p>}</details>
}
const palette=["#999","#d1dad8","#7bbfff","#83dfa9","#ffa964","#ff8580"];
export function Reports({memberId=null,classId=null}){
 const [data,set]=useState(null),[filter,choose]=useState(""),[error,fail]=useState(""),[rev,update]=useState(0);
 useEffect(()=>{
  let active=true;set(null);fail("");
  rpc("sweat_reports",{member_id:memberId,class_id_filter:classId})
   .then(rows=>{if(active)set(rows.map(summarize))}).catch(e=>{if(active)fail(e.message)});
  return()=>{active=false}
 },[memberId,classId,rev]);
 const rows=(data||[]).filter(x=>!filter||x.class_type_id===filter);
 if(classId&&!rows.length)return null;
 const content=<>
 {!memberId&&!classId&&<Consent refresh={()=>update(x=>x+1)}/>}
 {!classId&&<label>심박 기록<select value={filter} onChange={e=>choose(e.target.value)}><option value="">전체 스웻</option><option value="gentle_sweat">Gentle Sweat</option><option value="bomb_sweat">Bomb Sweat</option></select></label>}
 {error?<p role="alert">{error}</p>:data&&!rows.length?<p>수업을 마친 후 수신한 심박 기록이 여기에 표시됩니다.</p>:null}
 {!classId&&["week","month"].map(period=>{const list=trend(rows,period);return list.length>0&&<details className="g-panel" key={period}><summary>{period==="week"?"주간":"월간"} 추이 · 평균 심박</summary>{list.map(r=><p key={r.key}>{r.key} · {r.n}회 · {r.avg} BPM</p>)}</details>})}
 {rows.map((r,i)=>{
  const prev=rows.slice(i+1).find(x=>x.class_type_id===r.class_type_id&&x.duration_minutes===r.duration_minutes);
  return <details key={r.id} className="g-panel" open={!!classId}><summary>{seoulDate(r.starts_at)} · {r.title}</summary>
   <p>평균 {r.avg} · 최고 {r.peak} BPM · 수신율 {r.coverage}%</p>
   <svg width="100%" viewBox="0 0 600 160" role="img" aria-label="전체 심박 흐름">{r.points.map(([slot,v,z])=><rect key={slot} x={slot*600/r.slots} width={600/r.slots} y={160-v*.6} height={v*.6} fill={palette[z]}/>)}</svg>
   {r.maximum?<><p>고강도 Z4 + Z5 · {elapsed(r.high)}</p>{r.zones.map((n,z)=><div key={z} style={{color:palette[z]}}>{z?"Z"+z:"Z1 미만"}　{elapsed(n)}</div>)}</>:<p>최대심박 기준이 없어 영역은 생략했습니다.</p>}
   {prev&&r.coverage>=90&&prev.coverage>=90&&r.maximum&&prev.maximum===r.maximum&&<p>이전 같은 유형·길이 수업과 비교 · 고강도 {elapsed(prev.high)} → {elapsed(r.high)}</p>}
  </details>
 })}
 </>;
 return classId?<details className="g-panel"><summary>내 운동 리포트 보기</summary>{content}</details>:content
}
export function RecordTabs({member}){
 const [tab,select]=useState(0);
 return <><div className="g-actions">{["스트렝스","스웻","TT 기록"].map((title,i)=><button type="button" key={title} className={i===tab?"g-primary":""} aria-pressed={i===tab} onClick={()=>select(i)}>{title}</button>)}</div>
 {tab===2?(member?<AdminSweatThresholdSettings memberId={member.id}/>:<Benchmarks ttOnly/>):<>
 {tab===1&&<Reports key={member?.id||"self"} memberId={member?.id}/>}
 <MemberTrainingHistory key={tab} member={member} sweat={tab===1}/></>}</>
}
