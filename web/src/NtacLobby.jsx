import {useState,useEffect,useRef} from 'react'
import {supabase} from './lib/supabase.js'
import {Join27} from './Season27.jsx'
import {loadWeeklyProgramsFromSupabase} from './data/weeklyPrograms.js'
import './NtacArcade.css'
import './RunningHub.css'

const events={
 rate:['수행률','%', [100,100,75]],
 meters:['누적 거리',' km',[18.5,15.2,12]],
 streak:['연속 달성','주',[4,3,2]],
 gain:['페이스 향상','%',[6.1,4.2,3.8]]
}
function Podium(){
 const [scores,set]=useState(null),[event,pick]=useState('rate')
 useEffect(()=>{
  let live=true
  async function read(){
   try{
    const {data,error}=await supabase.rpc('ntac_arcade27',{op:'preview',span:'season'})
    if(live)set(error?{}:data?.scores||{})
   }catch{if(live)set({})}
  }
  read()
  return ()=>{live=false}
 },[])
 const [label,unit,example]=events[event]
 const real=scores?.[event]?.length===3
 const values=real?scores[event]:example
 return <section className="panel27">
  <div className="row27"><h3>시즌 리더보드</h3><span className="mono27">{!scores?'LOADING':real?'익명 TOP 3':'예시 · DEMO'}</span></div>
  <div className="tabs27 metrics27">{Object.entries(events).map(([k,[name]])=><button type="button" key={k} aria-pressed={k===event} onClick={()=>pick(k)}>{name}</button>)}</div>
  {scores&&<div aria-live="polite">
   {values.map((score,i)=>{
    const rank=values.indexOf(score)+1
    return <div className="place27" key={i}>
     <span className="rank27" style={{color:['','#ffda75','#dae6f0','#efb380'][rank]}}>#{rank}</span>
     <div>{real?'러너 '+(i+1):'예시 러너 '+(i+1)}<div className="bar27"><i style={{width:Math.max(0,100*score/Math.max(1,values[0]))+'%'}}/></div></div>
     <b>{event==='gain'&&score>0?'+':''}{score}{unit}</b>
    </div>
   })}
   <p>{!real?'실제 순위가 아닌 화면 예시입니다. ':''}{event==='rate'?'주 2회든 4회든 목표를 모두 채우면 공동 1위예요.':label+' 순위는 시즌 기록을 기준으로 해요.'}</p>
  </div>}
 </section>
}

export default function NtacLobby({children}){
 const [gate,set]=useState(null),[opening,open]=useState(false),[busy,wait]=useState(true),[error,warn]=useState('')
 const seq=useRef(0),form=useRef(null),lock=useRef(false)
 async function check(payload={},background=false){
  if(lock.current&&background)return
  const id=++seq.current
  if(!background){wait(true);lock.current=true}
  try{
   const {data,error}=await supabase.rpc('season27_gate',{payload})
   if(id!==seq.current)return
   if(error||!data)throw error||new Error()
   if(data.approved&&!data.pending&&!gate?.approved)await loadWeeklyProgramsFromSupabase()
   if(id!==seq.current)return
   set(data);warn('')
   if(data.pending||payload.action==='cancel'){open(false);if(payload.action)window.scrollTo(0,0)}
  }catch(e){
   if(id===seq.current){
    if(!payload.action)set(null)
    warn(e?.code==='P0001'?e.message:'참여 상태를 확인하지 못했습니다. 다시 시도해 주세요.')
   }
  }finally{if(id===seq.current){lock.current=false;wait(false)}}
 }
 useEffect(()=>{
  check()
  return ()=>{seq.current++;lock.current=false}
 },[])
 useEffect(()=>{
  if(!gate)return
  const reload=()=>{if(!document.hidden)check({},true)}
  window.addEventListener('focus',reload)
  const timer=gate.pending?setInterval(reload,30000):null
  return ()=>{clearInterval(timer);window.removeEventListener('focus',reload)}
 },[gate])
 useEffect(()=>{if(opening)form.current?.scrollIntoView({block:'start'})},[opening])
 if(gate?.approved===true&&!gate.pending)return children
 const early=gate?.today<'2027-01-02',ended=gate?.today>'2027-05-16'
 return <div className="app ntac-run-app">
  <div className="arc27">
   {error&&<div className="panel27" role="alert">{error}<button disabled={busy} onClick={()=>check()}>다시 확인</button></div>}
   {!gate&&busy&&<p role="status">참여 상태 확인 중…</p>}
   {gate&&<>
    <div className="panel27 cab27">
     <div className="mono27">NTAC / 19 WEEKS</div>
     <h2>인천 HYROX 러닝 챌린지</h2>
     <div className="score27">01.04 — 05.16</div>
     <p>1월 4일 시즌 시작 · 주 2~4회, 내 페이스로 달려요. 매주 목표를 채우고 연속 달성 기록을 쌓아 보세요.</p>
     {gate.pending?<div role="status">
      <h3>신청 완료 · 승인 대기 중</h3><p>관장님이 승인하면 이곳에서 첫 훈련을 확인할 수 있어요.</p>
      <button className="join27" disabled={busy} onClick={()=>check()}>승인 상태 확인</button>
      <button style={{marginTop:8}} disabled={busy} onClick={()=>{if(window.confirm('참여 신청을 취소할까요?'))check({action:'cancel'})}}>신청 취소</button>
     </div>:ended?<h3>이번 시즌이 종료됐어요.</h3>:!gate.seasonEligible?<p>참여 자격은 데스크에 문의해 주세요.</p>:early?<h3>1월 2일 무료 신청 오픈</h3>:
     <button className="join27" disabled={busy} onClick={()=>open(!opening)}>{opening?'신청서 접기':'무료 참여 신청하기'}</button>}
    </div>
    <Podium/>
    <div className="panel27"><h3>승인 후 열리는 내 훈련</h3><p>개인별 주간 캘린더 · 구간 타이머 · 목표 페이스</p><p>워치 없이도 참여할 수 있어요. 훈련을 마치고 체감 강도만 남겨도 수행률에 반영됩니다.</p></div>
   </>}
  </div>
  {opening&&gate?.seasonEligible&&!gate.pending&&!early&&!ended&&<div className="nr" ref={form} style={{scrollMarginTop:20}}>
   <fieldset disabled={busy}><Join27 data={{...gate,applying:true,firstVisit:true}} request={p=>check({...p,action:'apply'})}/></fieldset>
   {error&&<p role="alert">{error}</p>}
  </div>}
 </div>
}
