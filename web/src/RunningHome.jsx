import {useEffect, useState} from 'react'
import {supabase} from './lib/supabase.js'
import {today} from './pt/model.js'
import {km} from './runMetrics.mjs'
import './RunningHome.css'

const table='ntac_home_race'
const fields='name,race_day'
function useRace(sample,watch=true){
 const [race,setRace]=useState(sample?.race)
 const [failed,fail]=useState(false)
 const [version,retry]=useState(0)
 useEffect(()=>{
   if(sample)return
   let active=true
   async function load(){
     try{
       const {data,error}=await supabase.from(table).select(fields).single()
       if(error||!data)throw error
       if(active){setRace(data);fail(false)}
     }catch{if(active)fail(true)}
   }
   load()
   const refresh=()=>{if(!document.hidden)load()}
   if(watch)document.addEventListener('visibilitychange',refresh)
   return ()=>{active=false;document.removeEventListener('visibilitychange',refresh)}
 },[sample,version,watch])
 return {race,setRace,failed,reload:()=>retry(v=>v+1)}
}

export function RaceSettings(){
 const {race,setRace,failed,reload}=useRace(null,false)
 const [busy,wait]=useState(false)
 const [notice,say]=useState('')
 const [version,reset]=useState(0)
 async function save(value){
   if(busy)return
   wait(true);say('')
   try{
     const {data,error}=await supabase.from(table).update(value).eq('singleton',true).select(fields).single()
     if(error||!data)throw error
     setRace(data);reset(v=>v+1)
     say(data.name?'회원 홈에 반영했습니다.':'대회 설정을 해제했습니다.')
   }catch{say('저장하지 못했습니다. 다시 시도해 주세요.')}
   finally{wait(false)}
 }
 return <details className="raceSettings">
   <summary>대회 D-DAY 설정{race?.name&&<span>{race.name} · {race.race_day}</span>}</summary>
   {failed?<button onClick={reload}>다시 불러오기</button>:!race?<p>불러오는 중…</p>:
    <form key={version} onSubmit={e=>{
      e.preventDefault()
      const f=new FormData(e.currentTarget)
      const name=f.get('raceName').trim()
      if(!name){say('대회명을 입력해 주세요.');return}
      save({name,race_day:f.get('raceDay')})
    }}>
     <fieldset disabled={busy}>
       <label>대회명<input name="raceName" maxLength={80} required defaultValue={race.name||''}/></label>
       <label>대회 날짜<input name="raceDay" type="date" min={today()} max="9999-12-31" required defaultValue={race.race_day||''}/></label>
       <button className="pt-primary">{busy?'저장 중…':'대회 저장'}</button>
       {race.name&&<button type="button" onClick={()=>{if(window.confirm('회원 홈에서 대회 일정을 해제할까요?'))save({name:null,race_day:null})}}>설정 해제</button>}
     </fieldset>
    </form>}
   <small>모든 NTAC 회원 홈에 표시됩니다.</small>
   {notice&&<p role="status">{notice}</p>}
 </details>
}

export default function RunningHome({sample,day,wk,goal,pct,plans,list,navigate}){
 const {race,failed,reload}=useRace(sample)
 const days=race?.race_day?Math.round((Date.parse(race.race_day)-Date.parse(day))/86400000):null
 const next=plans.filter(x=>x.date>=day).sort((a,b)=>a.date.localeCompare(b.date))
 const logged=list.filter(x=>x.day===day).length
 const upcoming=next.filter(x=>x.date===day)[logged]||next.find(x=>x.date>day)
 const when=d=>new Intl.DateTimeFormat('ko-KR',{month:'long',day:'numeric',weekday:'short',timeZone:'UTC'}).format(new Date(d))
 return <div className="nr nr-home"><div className="runOverview">
  <section className="homeRace">
   <div><small>목표 대회</small>
    {failed?<button onClick={reload}>대회 다시 불러오기</button>:race?.name?<><h2>{race.name}</h2><p>{race.race_day.slice(0,4)}년 {when(race.race_day)}</p></>:<h2>{race?'대회 일정 미정':'불러오는 중…'}</h2>}</div>
   {!failed&&days!==null&&<strong>{days===0?'D-DAY':days>0?'D-'+days:'대회 종료'}</strong>}
  </section>
  <section className="homeWeek">
   <div className="overviewHead"><h3>이번 주 러닝</h3><button onClick={()=>navigate('stats')}>통계 보기 ›</button></div>
   <div className="nrSummary"><div><h2>{km(wk.meters)}{goal?.meters>0&&<span> / {km(goal.meters)}</span>} km</h2>
    <p>{wk.runs}{goal?.runs>0?' / '+goal.runs:''}회</p></div>
    {pct!==null&&<div className="nrRing" style={{'--fill':pct+'%'}}><b>{pct}%</b></div>}</div>
   {goal?.task&&<p>{goal.task}</p>}
  </section>
  <section className="homeNext">
   <div className="overviewHead"><h3>다음 훈련</h3><button onClick={()=>navigate('training',upcoming?.date)}>캘린더 ›</button></div>
   {upcoming?<><small>{upcoming.date===day?'오늘':when(upcoming.date)} · {upcoming.sessionType}</small>
    <h2>{upcoming.title}</h2>{upcoming.target&&<p>{upcoming.target}</p>}</>:<p>예정된 러닝이 없습니다.</p>}
  </section>
  <section className="homeFeedback"><h3>코치 피드백</h3>
    <p>{goal?.feedback?.trim()||'이번 주 피드백이 아직 없습니다.'}</p>
  </section>
 </div></div>
}
