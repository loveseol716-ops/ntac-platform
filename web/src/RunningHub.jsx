import RunSource from './RunSource27.jsx'
import RunningPaceSection from './RunningPaceSection.jsx'
import GarminLink from './GarminLink.jsx'
import {Join27} from './Season27.jsx'
import {completion27,assigned27,memberAt,tier,title27,index27,start27,end27,fmt,names} from './season27.mjs'
import {useState,useEffect,useRef} from 'react'
import {supabase} from './lib/supabase.js'
import {shift,km,clock,pace,score,total,period} from './runMetrics.mjs'
import './RunningHub.css'

import {getPublishedWorkouts} from './data/weeklyPrograms.js'
import RunningHome from './RunningHome.jsx'
import TrainingPage from './pages/TrainingPage.jsx'
function PaceFields({type,value}){
 if(!type)return null
 if(type==='ZONE 2')return <><input type="hidden" name="use27" value="1"/><p>Zone 2 기록은 러닝 통계에 반영하며 자동 강도·페이스 보정에는 사용하지 않습니다.</p></>
 return <details><summary>{type} · 기록 설정</summary>
 <label><input type="checkbox" name="use27" defaultChecked/>이 과제의 페이스 추천에 반영</label>
 {type!=='ZONE 2'&&<label>{type==='FARTLEK'?'빠른':'역치'} 구간 평균 페이스 (선택)
 <input name="split27" placeholder="분:초/km 예시 5:20" pattern="(0?[2-9]|1[0-4]):[0-5][0-9]|15:00" title="2:00~15:00 사이의 분:초로 입력하세요." defaultValue={value?Math.floor(value/60)+':'+String(value%60).padStart(2,'0'):''}/>
 <small>모르면 비워 두세요. 구간 페이스 추천은 보류됩니다.</small></label>}
 </details>
}
function paceData(f,type){
 const session27=f.has('use27')?type:null
 const [m,s]=(f.get('split27')||'').split(':')
 return {session27,work_pace27:session27&&m?60*Number(m)+Number(s):null}
}
function WeeklyProgress({wk,goal,pct,visible}){
 if(!visible)return <p>공유 동의 전에는 기록을 볼 수 없습니다.</p>
 const metrics=[['거리',wk.meters,goal?.meters,'km'],['횟수',wk.runs,goal?.runs,'회']]
 return <><div className="nrSummary"><div><h2>{km(wk.meters)} <span>km</span></h2>
 <p>{wk.runs}회　·　{pace(wk)} /km</p></div>
 {pct!==null&&<div className="nrRing" style={{'--fill':pct+'%'}}><b>{pct}%</b></div>}</div>
 {metrics.filter(x=>x[2]>0).map(([label,value,target,unit])=><div key={label}>
 <div className="nrLine"><span>{label} 목표</span><b>{unit==='km'?km(value):value} / {unit==='km'?km(target):target} {unit}</b></div>
 <progress aria-label={label+' 달성률'} value={Math.min(value,target)} max={target}/></div>)}
 {pct===null?<p>이번 주에 배정된 거리·횟수 목표가 없습니다.</p>:<p>{pct===100?'이번 주 목표를 달성했습니다.':goal.meters&&goal.runs?'거리와 횟수 중 낮은 달성률을 적용합니다.':''}</p>}</>
}

function allTime(list,today){
 const start=list.reduce((first,e)=>e.day<first?e.day:first,today)
 const [y,m]=start.split('-').map(Number)
 const months=(+today.slice(0,4)-y)*12+Number(today.slice(5,7))-m+1
 const annual=months>12
 const chunks=[]
 for(let i=0;i<(annual?+today.slice(0,4)-y+1:months);i++){
  const date=new Date(Date.UTC(y,annual?i*12:m-1+i,1))
  const from=date.toISOString().slice(0,10)
  date.setUTCMonth(date.getUTCMonth()+(annual?12:1))
  const to=shift(date.toISOString().slice(0,10),-1)
  chunks.push([from,to>today?today:to,annual?from.slice(0,4):Number(from.slice(5,7))+'월'])
 }
 return {start,end:today,chunks}
}

function Activities({rows,mine,coach,open,request}){
 const [month,filter]=useState('')
 const [page,turn]=useState(0)
 const sorted=[...rows].sort((a,b)=>b.day.localeCompare(a.day))
 const months=[...new Set(sorted.map(e=>e.day.slice(0,7)))]
 const items=sorted.filter(e=>e.day.startsWith(month))
 const pages=Math.ceil(items.length/5)
 return <section className="nrHistory">
 <div className="nrRow"><h3>활동 내역 <small>{items.length}건</small></h3>
 {months.length>1&&<select aria-label="활동 월 선택" value={month} onChange={e=>{filter(e.target.value);turn(0)}}>
 <option value="">모든 월</option>{months.map(m=><option key={m} value={m}>{m.replace('-','년 ')}월</option>)}</select>}</div>
 {items.slice(page*5,page*5+5).map(e=><details key={e.id}><summary><span>{e.day.slice(2).replaceAll("-",".")}</span><b>{km(e.meters)} km</b><span>{pace(e)} /km</span></summary>
 <p>{e.day} · {e.garmin_start27?(e.source27?'Garmin · 훈련':'Garmin · 개인 러닝'):e.source27==='plan'?'예상 거리':e.source27==='watch'?'워치 실측':kinds[e.kind]} · {clock(e.seconds)} (분:초) {e.rpe?(e.session27?'· 마지막 메인 RPE ':'· RPE ')+e.rpe:''} {e.trainer?'· 트레이너':''}</p>
 {mine&&!coach&&<div className="nrRow"><button disabled={!!e.garmin_start27&&!e.source27} onClick={()=>{open(e);window.scrollTo(0,0)}}>수정</button><button onClick={()=>{if(window.confirm('이 러닝 기록을 삭제할까요?'))request({action:'delete',id:e.id})}}>삭제</button></div>}</details>)}
 {pages>1&&<div className="nrRow"><button aria-label="이전 활동 페이지" disabled={!page} onClick={()=>turn(page-1)}>‹</button>
 <strong aria-live="polite">{page+1} / {pages}</strong>
 <button aria-label="다음 활동 페이지" disabled={page+1>=pages} onClick={()=>turn(page+1)}>›</button></div>}
 </section>
}

function Trends({cur,bars,peak,unit,list,start,end,today,week,day}){
 const [chosen,choose]=useState(null)
 const prev=period(day,week,unit,-1)
 const priorEnd=today>=start&&today<end?(unit==='년'&&today.slice(5)!=='02-29'?prev.start.slice(0,4)+today.slice(4):shift(prev.start,(Date.parse(today)-Date.parse(start))/86400000)):prev.end
 const before=total(list,prev.start,priorEnd>prev.end?prev.end:priorEnd)
 const diff=cur.meters-before.meters
 const point=chosen===null?null:bars[chosen]
 const seconds=b=>b.meters?b.seconds*1000/b.meters:null
 const speed=bars.map(seconds).filter(v=>v!==null)
 const low=Math.min(...speed),high=Math.max(...speed)
 const points=bars.map((b,i)=>b.meters?[(i+.5)*300/bars.length,high===low?39:10+58*(seconds(b)-low)/(high-low),i]:null).filter(Boolean)
 return <>
 <div className="nrSummary"><div><small>누적 거리</small><h2>{km(cur.meters)} <span>km</span></h2></div>
 {unit!=='전체'&&before.runs>0&&today>=start&&<div className="nrDelta">{unit==='주'?'지난주':unit==='월'?'지난달':'작년'} {today<end?'동기간':''} 대비<br/><b>{diff>0?'+':''}{km(diff)} km</b></div>}</div>
 <div className="nrStats"><div>평균 페이스<b>{pace(cur)} /km</b></div><div>러닝 횟수<b>{cur.runs}회</b></div><div>총 시간 (분:초)<b>{clock(cur.seconds)}</b></div></div>
 {!cur.runs?<p>이 기간에 입력된 러닝 기록이 없습니다.</p>:<>
 <div className="nrLine"><b>거리</b><span>최대 {km(peak)} km</span></div>
 <div className="nrChart">{bars.map((b,i)=><button type="button" aria-pressed={chosen===i} key={i} aria-label={b.label+' '+km(b.meters)+' km'} onClick={()=>choose(chosen===i?null:i)}>
 <i style={{height:b.meters?Math.max(4,b.meters/peak*92):2,opacity:b.meters?1:.2}}/><span>{b.label}</span></button>)}</div>
 <div className="nrLine"><b>평균 페이스</b><span>빠를수록 위쪽 · 분/km</span></div>
 <svg role="img" aria-label="구간별 평균 페이스 추이" className="nrPace" viewBox="0 0 300 78">
 {[10,39,68].map(y=><path key={y} d={'M0 '+y+'H300'} stroke="var(--ntac-line)" strokeDasharray="3 3"/>)}
 <polyline fill="none" stroke="#98cab5" strokeWidth="2" points={points.map(([x,y])=>x+','+y).join(' ')}/>
 {points.map(([x,y,i])=><circle cx={x} cy={y} r={chosen===i?5:3} fill={chosen===i?'#fff':'#98cab5'} key={i}><title>{bars[i].label+' '+pace(bars[i])}</title></circle>)}
 </svg>
 <div className="nrLine"><span>가장 빠름 {clock(Math.round(low))}</span><span>가장 느림 {clock(Math.round(high))}</span></div>
 <p className="nrTip">{point?point.label+' · '+km(point.meters)+' km · '+pace(point)+' /km · '+point.runs+'회':'거리 막대를 누르면 해당 구간의 기록을 볼 수 있습니다.'}</p>
 <details><summary>구간별 통계</summary>{bars.map(b=><div className="nrLine" key={b.label}><b>{b.label}</b><span>{km(b.meters)} km</span><span>{pace(b)} /km</span></div>)}</details>
 </>}
 </>
}

const kinds={out:'야외',in:'트레드밀',unknown:'미지정'}
const short=d=>d.slice(5).replace('-','.')
const number=(f,key)=>Number(f.get(key)||0)
const meters=f=>Math.round(number(f,'km')*1000)

export default function RunningHub({profile,mode,navigate,start:launch,sample,initialDay,intensity={},setIntensity}){
 const [selectedRun,pickRun]=useState('')
 const [garminOpen]=useState(()=>mode==='settings'&&new URLSearchParams(location.search).has('garmin'))
 const [data,set]=useState(null),[who,target]=useState(sample?.member.id||profile.id),[day,date]=useState(initialDay||'')
 const [unit,periodTab]=useState(sample&&mode==='stats'?'월':'주'),[tab,go]=useState('기록')
 const [busy,wait]=useState(false),[error,warn]=useState(''),[msg,say]=useState('')
 const [edit,open]=useState(null),[version,bump]=useState(0)
 const serial=useRef(0)
 const coach=mode==="coach", home=mode==="home", training=mode==="training", stats=mode==="stats"
 const mine=who===profile.id
 const activity=useRef(null)
 function showActivity(){
   const el=activity.current
   if(!el)return
   if(el.tagName==='DETAILS')el.open=true
   el.scrollIntoView({block:'center'})
   el.querySelector('input[name="km"]')?.focus({preventScroll:true})
 }
 const sourceRef=useRef(null)
 const [effort,setEffort]=useState(null)
 const [rating,rate]=useState(false)
 const [performed,setPerformed]=useState('')
 async function request(body={},id=who,when=day){
  const seq=++serial.current
  wait(true);warn('');say('')
  try{
   const payload={who:id,day:when||null,...body}
   const {data:r,error:e}=sample?sample.request(payload,mode):await supabase.rpc('ntac_runs',{payload})
   if(seq!==serial.current)return
   if(e)throw e
   if(training&&!when&&!body.action&&r.today<start27&&r.seasonEligible&&r.weeks27?.[0]?.active)return request({},id,start27)
   if(!sample&&id===profile.id&&r.consent&&r.season27?.length){
     const scores=await supabase.from('run_trainer_records')
       .select('id,program_id,program_name,target_rpe_min,target_rpe_max,actual_rpe,completed_at')
       .eq('user_id',id).like('program_id','ic27-%').order('completed_at',{ascending:false}).limit(90)
     if(seq!==serial.current)return
     r.results27=scores.data||[]
   }
   set(r);target(id);date(body.day||when||r.today)
   if(['complete27','link27'].includes(body.action))rate(false)
   if(body.action==='season27'||body.action==='withdraw')setIntensity?.({})
   if(body.action==='season27'&&home&&r.season27?.length){navigate('training',r.today<start27?start27:r.today);return}
   if(body.action){
    say(({link27:'실측 기록을 반영했습니다.',complete27:'운동 완료 · 기록을 저장했습니다.',season27:'인천 시즌 배정이 완료되었습니다.',season27_c:'확장 설정을 저장했습니다.',save:'기록을 저장했습니다.',delete:'기록을 삭제했습니다.',settings:'공유 설정을 저장했습니다.',withdraw:'러닝 데이터를 삭제했습니다.',goal:'과제를 저장했습니다.',note:'피드백을 저장했습니다.'})[body.action])
    open(null);bump(v=>v+1)
    if(['settings','withdraw','save'].includes(body.action))go('기록')
    window.scrollTo(0,0)
   }
  }catch(e){
   if(seq===serial.current)warn(e.code==='P0001'?e.message:'저장 또는 조회에 실패했습니다. 입력값과 연결 상태를 확인해 주세요.')
  }finally{if(seq===serial.current)wait(false)}
 }
 useEffect(()=>{
   request()
   let midnight
   if(home&&!sample){
     const refresh=()=>{if(!document.hidden)request({},profile.id,'')}
     const schedule=()=>{
       midnight=setTimeout(()=>{refresh();schedule()},86400000-(Date.now()+9*3600000)%86400000+1000)
     }
     schedule()
     document.addEventListener('visibilitychange',refresh)
     window.addEventListener('ntac-benchmarks-saved',refresh)
     return ()=>{serial.current++;clearTimeout(midnight);document.removeEventListener('visibilitychange',refresh);window.removeEventListener('ntac-benchmarks-saved',refresh)}
   }
   return()=>{serial.current++}
 },[])
 const submit=fn=>e=>{e.preventDefault();if(!busy)request(fn(new FormData(e.currentTarget)))}
 function change(id,when){
  rate(false);open(null);go('기록');warn('');say('');request({},id,when)
 }
 if(!data)return <div className={`nr nr-${mode}`}><section>{error||'러닝 기록을 불러오는 중…'}{error&&<button onClick={()=>change(profile.id,'')}>내 기록 다시 열기</button>}</section></div>
 const {today,week,goal:manual,visible,staff,consent}=data
 const plans=assigned27(data,(sample?sample.plans:getPublishedWorkouts()).filter(x=>x.category==='RUN'),intensity)
 const active=memberAt(data,week),inSeason=week>=start27&&week<=end27
 const current=plans.filter(x=>x.season&&x.date>=week&&x.date<=shift(week,6))
 const firstDay=data.early27?'2026-12-31':start27
 const workout=current.find(x=>x.date===day)
 const type27=current.find(x=>x.date===day&&!active?.rpe_only&&week!=='2027-05-10'&&x.sessionType!=='적응')?.sessionType
 const auto=current.length?{meters:0,runs:current.filter(x=>!x.optional).length,task:title27(index27(week))+' · '+fmt(current.reduce((s,x)=>s+(x.optional?0:x.duration),0))+(current.some(x=>x.optional)?' + 선택 조깅':''),feedback:manual?.feedback}:null
 const goal=manual?.meters||manual?.runs?manual:auto||manual
 const list=data.entries||[],wk=total(list,week,shift(week,6)),pct=score(wk,goal)
 const {start,end,chunks}=unit==='전체'?allTime(list,today):period(day,week,unit),cur=total(list,start,end)
 const bars=chunks.map(([a,b,label])=>({...total(list,a,b),label}))
 const peak=Math.max(1,...bars.map(b=>b.meters))
 const maxDay=coach||training?shift(today,360):today
 const move=n=>{const s=period(day,week,unit,n).start;change(who,s)}
 const editingTrainer=edit?.trainer
 if(!sample&&mine&&(home||training)&&data.seasonEligible&&!data.season27?.length&&today<=end27&&(today>=start27||data.setup27)){
   return <div className="nr nr-training setup27"><fieldset disabled={busy}>
     <Join27 data={data} request={request}/>
     {error&&<p role="alert">{error}</p>}
   </fieldset></div>
 }
 if(home)return <RunningHome day={today} {...{sample,wk,goal,pct,plans,list,navigate}}/>
 const choices=mode==='settings'?plans.filter(x=>x.season&&x.adjustable&&x.date>=today&&!list.some(e=>(e.scheduled27||e.day)===x.date&&(e.source27||e.session27)&&e.rpe)).sort((a,b)=>a.date.localeCompare(b.date)):[]
 const run=choices.find(x=>x.date===selectedRun)||choices[0]
 const done=list.find(e=>(e.scheduled27||e.day)===day&&(e.source27||e.session27)&&e.rpe)
 const finishTrainer=async(rpe,started,base,src)=>{
   const payload={...completion27(workout,rpe),actual27:today,via:'trainer',started,base,who,...src}
   const result=sample?sample.request(payload,mode):await supabase.rpc('ntac_runs',{payload})
   if(result.error)throw result.error
 }
 const assigned=!!(goal?.meters||goal?.runs||goal?.task?.trim())
 const sessions=(data.trainer||[]).filter(t=>t.day===day)
 const selectDate=value=>{
  rate(false)
  if(value>=week&&value<=shift(week,6)&&value.slice(0,4)===day.slice(0,4)){
   open(null);warn('');say('');date(value)
  }else change(who,value)
 }
 return <div className={`nr nr-${mode}`}>
 <fieldset disabled={busy}>
<div className="nrRow"><h2>{({training:'러닝 트레이닝',stats:'러닝 통계',coach:'러닝 통계',settings:'마이'})[mode]}</h2>
{stats&&visible&&unit!=='전체'&&(today<start||today>end)&&
 <button type="button" className="nrToday" onClick={()=>change(who,today)}>
  {{'주':'이번 주로 이동','월':'이번 달로 이동','년':'올해로 이동'}[unit]}
 </button>}
{coach&&day!==today&&<button type="button" className="nrToday" onClick={()=>change(who,today)}>오늘 날짜로 이동</button>}</div>
 {mode==='settings'&&mine&&!sample&&<>
   <Join27 compact key={version} data={data} request={request}/>
   <details name="run-options">
     <summary><span>날짜별 훈련 강도</span>{run&&<small>{short(run.date)} · {['가볍게','기본','강하게'][run.intensity+1]}</small>}</summary>
     {run?<>
       <select aria-label="훈련 선택" value={run.date} onChange={e=>pickRun(e.target.value)}>
         {choices.map(x=><option key={x.date} value={x.date}>{short(x.date)} · {x.title}</option>)}
       </select>
       <div className="myEffort" role="group" aria-label="훈련 강도">
         {[-1,0,...(run.canPush?[1]:[])].map(v=><button key={v} type="button" aria-pressed={v===run.intensity} onClick={()=>setIntensity(cur=>({...cur,[run.date]:v}))}>{['가볍게','기본','강하게'][v+1]}</button>)}
       </div>
       <p aria-live="polite">{run.target}</p>
       <p>선택한 훈련에만 적용되며 새로고침하면 초기화됩니다.</p>
     </>:<p>현재 강도를 조절할 수 있는 훈련이 없습니다.</p>}
   </details>
   <details name="run-options"><summary>30분 TT 페이스</summary><RunningPaceSection memberId={profile.id}/></details>
   <details name="run-options" open={garminOpen}><summary>Garmin 연결</summary><GarminLink consent={consent}/></details>
 </>}
 {staff&&coach&&<label>회원 선택
 <select value={who} onChange={e=>change(e.target.value,day)}>
 {!sample&&<option value={profile.id}>내 계정</option>}
 {(data.people||[]).map(p=><option key={p.id} value={p.id}>{p.name||'이름 미등록'} · {p.shared?'기록 공유':'과제 배정'}</option>)}
 </select></label>}
 {error&&<p role="alert">{error}</p>}{msg&&<p role="status">{msg}</p>}
{tab==='설정'&&<button onClick={()=>go('기록')}>← 돌아가기</button>}
{tab!=='설정'&&mode!=='settings'&&<>
 {coach&&<div className="nrRow">
 <button aria-label="이전 주" disabled={week<'2020-01-08'} onClick={()=>change(who,shift(week,-7))}>‹</button>
 <label className="nrDate">{week.slice(0,4)} · {short(week)} – {short(shift(week,6))}<input aria-label="조회할 날짜" type="date" value={day} min="2020-01-01" max={maxDay} onChange={e=>{if(e.target.value&&e.target.validity.valid)change(who,e.target.value)}}/></label>
 <button aria-label="다음 주" disabled={shift(week,7)>maxDay} onClick={()=>change(who,shift(week,7))}>›</button></div>}
 {coach&&active&&inSeason&&<section><h3>인천 시즌 · {tier(active).l<0?'적응':names[tier(active).l]} · 주 {active.freq}회</h3>
 <p>{active.rpe_only?'RPE 기반':'기록 기반 페이스'} · 최근 주 평균 {active.mins}분 · 최장 {active.longest}분</p>
 {tier(active).rank===4&&!mine&&<button onClick={()=>request({action:'season27_c',approve:!active.c_ok})}>{active.c_ok?'B로 변경':'C 확장 승인'}</button>}
 </section>}
 {(training||coach)&&!(training&&today<start27&&current.length)&&<section className="nrHero"><small>{short(week)} – {short(shift(week,6))}　·　주간 과제</small>
{active&&inSeason&&!current.length?<p>이 주차는 공개가 중지되었습니다.</p>:!coach&&!assigned&&!wk.runs?<p>이번 주에 배정된 러닝 과제가 없습니다.</p>:<WeeklyProgress wk={wk} goal={goal} visible={visible} pct={pct}/>}
{goal?.task&&<p>{goal.task}</p>}
 {current[0]?.assignmentReason&&<p className="logHint">{current[0].assignmentReason}</p>}
 {goal?.feedback&&<div className="nrNote"><b>코치 피드백</b><p>{goal.feedback}</p></div>}
</section>}
{training&&<TrainingPage day={day} today={today} entries={list} plans={plans} limit={maxDay} select={selectDate} start={x=>launch({...x,actualDate27:today,sample27:!!sample,finish27:workout&&mine&&consent&&!done&&today>=firstDay?finishTrainer:null})} logActivity={mine&&!workout?showActivity:null}
 workout={workout} recording={rating}
 onRecord={workout&&mine&&consent&&!done&&!rating&&today>=firstDay?()=>{
   setPerformed(day<=today?day:today)
   setEffort(null)
   rate(true)
 }:null}>
 {mine&&workout&&today<firstDay&&<p className="logHint">1월 4일 시즌 시작 후 완료할 수 있어요.</p>}
 {mine&&((workout&&today>=firstDay)||(day<=today&&!current.length&&(assigned||plans.some(x=>x.date===day))))&&(
 !consent?<button ref={activity} className="nrPrimary" onClick={()=>{go('설정');window.scrollTo(0,0)}}>활동 기록 동의하기</button>:
 workout?done?<><p className="done27">✓ 운동 완료 · RPE {done.rpe}</p>{done.day!==day&&<p className="logHint">실제 운동일 {done.day}</p>}
 {done.garmin_start27?<p>Garmin 연결됨 · {km(done.meters)} km · {clock(done.seconds)}</p>:
 !sample&&['plan','manual'].includes(done.source27)&&(!rating?
 <button type="button" onClick={()=>rate(true)}>Garmin 연결 · 실측 기록 입력</button>:
 <div className="quick27">
 <RunSource key={done.id} ref={sourceRef} day={done.day} late/>
 <button className="nrPrimary" type="button" onClick={()=>{
   const src=sourceRef.current.read()
   if(src)request({action:'link27',id:done.id,day,...src})
 }}>기록 반영</button>
 <button type="button" onClick={()=>rate(false)}>취소</button></div>)}</>:
 !rating?null:
 <div className="quick27">
 <label className="performed27">운동일<input type="date" value={performed} min={firstDay} max={today} onChange={e=>setPerformed(e.target.value)}/></label>
 {performed&&<RunSource key={performed} ref={sourceRef} day={performed} sample={!!sample}/>}
 <strong>마지막 메인 구간은 얼마나 힘들었나요?</strong>
 <div>{Array.from({length:10},(_,i)=><button type="button" key={i} aria-label={'RPE '+(i+1)} aria-pressed={effort===i+1} style={effort===i+1?{outline:'2px solid currentColor'}:undefined} onClick={()=>setEffort(i+1)}>{i+1}</button>)}</div>
 <small>1 매우 쉬움 · 10 최대 노력</small>
 <button type="button" className="nrPrimary" disabled={!effort||!performed||performed<firstDay||performed>today} onClick={()=>{
  const src=sourceRef.current.read()
  if(src)request({...completion27(workout,effort),actual27:performed,...src})
 }}>운동 완료 저장</button>
 <button type="button" onClick={()=>rate(false)}>취소</button></div>:
 <details ref={activity} key={day+version} className="taskActivity" open={!list.some(e=>e.day===day)}>
 <summary>{list.some(e=>e.day===day)?'활동 추가':'활동 기록'}</summary>
 <form onSubmit={submit(f=>({action:'save',...paceData(f,type27),day,kind:'unknown',meters:meters(f),seconds:60*number(f,'min')+number(f,'sec'),rpe:number(f,'effort27')||sessions.find(t=>t.id===f.get('session'))?.actual_rpe||null,trainer:f.get('session')||null}))}>
 {sessions.length>0&&<label>완료 세션<select name="session" onChange={e=>{
 const effort=e.target.form.elements.namedItem('effort27')
 if(effort)effort.value=sessions.find(t=>t.id===e.target.value)?.actual_rpe||''
 }}><option value="">연결 안 함</option>{sessions.map(t=><option key={t.id} value={t.id}>{t.program_name}</option>)}</select></label>}
 <div className="nrRow">
 <label>거리 (km)<input name="km" type="number" inputMode="decimal" min=".001" max="500" step=".001" required/></label>
 <label>시간 (분)<input name="min" type="number" inputMode="numeric" min="0" max="1440" required/></label>
 <label>초<input name="sec" type="number" inputMode="numeric" min="0" max="59" defaultValue="0"/></label>
 </div>

 <PaceFields type={type27}/>
 <button className="nrPrimary">활동 저장</button>
 </form></details>)}
</TrainingPage>}
 {stats&&list.some(e=>e.source27==='plan'&&e.day>=start&&e.day<=end)&&<p>프로그램 예상 거리와 시간이 포함되어 있습니다.</p>}
 {stats&&mine&&consent&&edit&&<section key={edit.id||editingTrainer||'new'}><h3>기록 수정</h3>
 <form onSubmit={submit(f=>({action:'save',...paceData(f,edit.session27),id:edit.id,day:f.get('day'),kind:f.get('kind'),meters:meters(f),seconds:60*number(f,'min')+number(f,'sec'),rpe:number(f,'rpe')||null,trainer:edit.trainer||null}))}>
 <PaceFields type={edit.session27} value={edit.work_pace27}/>
 {editingTrainer&&<p>러닝 트레이너 연동 · {edit.program_name||'완료 세션'}</p>}
 <label>운동일<input type="date" name="day" required min="2020-01-01" max={today} readOnly defaultValue={edit.day}/></label>
 <label>장소<select name="kind" defaultValue={edit.kind||'out'}>{Object.entries(kinds).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
 <div className="nrRow"><label>거리 (km)<input name="km" type="number" min=".001" max="500" step=".001" required defaultValue={edit.meters?edit.meters/1000:''}/></label>
 <label>시간 (분)<input name="min" type="number" min="0" max="1440" required defaultValue={edit.seconds?Math.floor(edit.seconds/60):''}/></label>
 <label>초<input name="sec" type="number" min="0" max="59" defaultValue={(edit.seconds||0)%60}/></label></div>
 <label>{edit.session27?"마지막 메인 구간 RPE":"운동 강도 · RPE"} (선택)<input name="rpe" type="number" min="1" max="10" placeholder="1 – 10" defaultValue={edit.rpe||''}/></label>
 <div className="nrRow"><button type="button" onClick={()=>open(null)}>취소</button><button className="nrPrimary">저장</button></div></form></section>}
 {coach&&staff&&<details key={who+week+version} open={false}><summary>주간 목표 및 피드백 작성</summary>
 <form onSubmit={submit(f=>({action:'goal',meters:meters(f),runs:number(f,'runs'),task:f.get('task')}))}>
 <p>{short(week)} – {short(shift(week,6))} · 수동 목표를 저장하면 시즌 목표보다 우선합니다.</p>
 <div className="nrRow"><label>목표 거리 (km)<input type="number" name="km" step=".001" min="0" max="500" defaultValue={(goal?.meters||0)/1000}/></label>
 <label>목표 횟수<input type="number" name="runs" min="0" max="50" defaultValue={manual?.runs||0}/></label></div>
 <textarea name="task" aria-label="과제 설명" maxLength="200" placeholder="예시 · 이지런 2회, 템포런 1회" defaultValue={manual?.task||''}/>
 <button className="nrPrimary">과제 저장</button></form>
 {visible&&consent?<form onSubmit={submit(f=>({action:'note',feedback:f.get('feedback')}))}><textarea aria-label="코치 피드백" name="feedback" maxLength="600" defaultValue={goal?.feedback||''} placeholder="이번 주 피드백을 작성하세요."/><button>피드백 저장</button></form>:<p>회원이 기록을 공유하면 담당 코치가 피드백을 작성할 수 있습니다.</p>}</details>}
{visible&&(stats||coach)&&<><section className="nrTrends"><div className="nrRow">{['주','월','년','전체'].map(t=><button key={t} aria-pressed={unit===t} onClick={()=>periodTab(t)}>{t==='전체'?t:t==='년'?'연간':t+'간'}</button>)}</div>
 {unit==='전체'?<p style={{textAlign:'center'}}>{cur.runs?start+' ~ '+end:'전체 기간'}</p>:<div className="nrRow"><button aria-label="이전 기간" disabled={period(day,week,unit,-1).start<'2020-01-01'} onClick={()=>move(-1)}>‹</button>
 <strong>{start} ~ {short(end)}</strong><button aria-label="다음 기간" disabled={period(day,week,unit,1).start>maxDay} onClick={()=>move(1)}>›</button></div>}

{stats&&unit==='주'&&pct!==null&&<div className="nrWeekRate"><div className="nrLine"><b>주간 과제 달성률</b><b>{pct}%</b></div><progress aria-label="주간 과제 달성률" max="100" value={pct}/><small>{[goal.meters?km(goal.meters)+' km':'',goal.runs?goal.runs+'회':''].filter(Boolean).join(' · ')} 목표</small></div>}
<Trends key={unit+start} {...{cur,bars,peak,unit,list,start,end,today,week,day}}/></section>
 {cur.runs>0&&<Activities key={who+unit+start+version} rows={cur.rows} {...{mine,coach,open,request}}/>}
 </>}
</>}
 {(tab==='설정'||mode==='settings')&&<details name="run-options" key={'privacy'+version} open={tab==='설정'}><summary>기록 동의 · 코치 공유<small>{!consent?'동의 필요':data.share?'공유 중':'비공개'}</small></summary>
 <p>시즌 훈련 기록은 통계에 반영됩니다. 자동 강도·페이스 보정에는 역치주와 Fartlek의 결과만 사용합니다. 워치 실측값이 없으면 프로그램 예상 거리와 시간이 포함됩니다.</p>
 <form onSubmit={submit(f=>({action:'settings',consent:f.has('consent'),share:f.has('share'),alias:''}))}>
 <p>개인 통계와 과제 달성률 계산을 위해 날짜, 장소 구분, 거리, 시간, 선택 입력한 운동 강도 및 연결한 트레이너 세션을 보관합니다. 거부해도 다른 NTAC 기능을 사용할 수 있습니다.</p>
 <label><input type="checkbox" name="consent" required defaultChecked={consent}/> [필수] 러닝 기록 및 관련 건강정보 처리에 동의합니다.</label>
 <label><input type="checkbox" name="share" defaultChecked={!!data.share}/> [선택] 담당 코치에게 기록과 달성률을 공유하고 피드백을 받습니다. 담당자 미배정 시 운영 관리자가 열람합니다.</label>
 <p>공유는 체크 해제 후 저장하면 중단됩니다. 기록은 동의 철회 또는 탈퇴 시 삭제합니다. <a href={import.meta.env.BASE_URL+'privacy.html'} target="_blank" rel="noreferrer">개인정보처리방침</a></p>
 <button className="nrPrimary">설정 저장</button></form>
 {consent&&<button onClick={()=>{if(window.confirm('전체 러닝 기록·과제·피드백을 삭제하고 동의를 철회할까요? 기존 러닝 트레이너 원본은 유지됩니다.'))request({action:'withdraw'})}}>러닝 동의 철회 및 기록 삭제</button>}</details>}
 {busy&&<p role="status">처리 중…</p>}
 </fieldset></div>
}