import {useEffect, useState} from 'react'
import {supabase} from './lib/supabase.js'
import {today} from './pt/model.js'
import {km} from './runMetrics.mjs'
import './RunningHome.css'

const table='ntac_home_race'
const fields='name,race_day,end_day'
const personal='ntac_personal_race'
const personalFields='uid,name,race_day,division'
function useRace(sample,watch=true){
 const [race,setRace]=useState(sample?.race)
 const [mine,setMine]=useState(sample?.mine||null)
 const [failed,fail]=useState(false)
 const [version,retry]=useState(0)
 useEffect(()=>{
   if(sample)return
   let active=true
   async function load(){
     try{
       const [{data,error},own]=await Promise.all([supabase.from(table).select(fields).single(),
       watch?supabase.from(personal).select(personalFields).maybeSingle():null])
       if(own?.error)throw own.error
       if(error||!data)throw error
       if(active){setRace(data);setMine(own?.data||null);fail(false)}
     }catch{if(active)fail(true)}
   }
   load()
   const refresh=()=>{if(!document.hidden)load()}
   if(watch)document.addEventListener('visibilitychange',refresh)
   return ()=>{active=false;document.removeEventListener('visibilitychange',refresh)}
 },[sample,version,watch])
 return {race,setRace,mine,setMine,failed,reload:()=>retry(v=>v+1)}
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
      const end=f.get('endDay')||null
      if(end&&end<f.get('raceDay')){say('종료일을 시작일 이후로 선택해 주세요.');return}
      save({name,race_day:f.get('raceDay'),end_day:end})
    }}>
     <fieldset disabled={busy}>
       <label>대회명<input name="raceName" maxLength={80} required defaultValue={race.name||''}/></label>
       <label>시작일<input name="raceDay" type="date" min={today()} max="9999-12-31" required defaultValue={race.race_day||''}/></label>
       <label>종료일 (선택)<input name="endDay" type="date" max="9999-12-31" defaultValue={race.end_day||''}/></label>
       <button className="pt-primary">{busy?'저장 중…':'대회 저장'}</button>
       {race.name&&<button type="button" onClick={()=>{if(window.confirm('회원 홈에서 대회 일정을 해제할까요?'))save({name:null,race_day:null,end_day:null})}}>설정 해제</button>}
     </fieldset>
    </form>}
   <small>개인 대회를 설정하지 않은 회원에게 표시됩니다.</small>
   {notice&&<p role="status">{notice}</p>}
 </details>
}

const divisions=['남자 오픈 싱글','여자 오픈 싱글','남자 프로 싱글','여자 프로 싱글','남자 오픈 더블','여자 오픈 더블','혼성 더블','남자 프로 더블','여자 프로 더블','남자 릴레이','여자 릴레이','혼성 릴레이']
const when=d=>new Intl.DateTimeFormat('ko-KR',{month:'long',day:'numeric',weekday:'short',timeZone:'UTC'}).format(new Date(d))
function RaceEditor({race,mine,day,busy,save,close}){
 const [custom,choose]=useState(!race.name||!!(mine&&(mine.name!==race.name||mine.race_day<race.race_day||mine.race_day>(race.end_day||race.race_day))))
 const [division,set]=useState(mine&&!divisions.includes(mine.division)?'other':mine?.division||'')
 const span=race.end_day?(Date.parse(race.end_day)-Date.parse(race.race_day))/86400000:0
 return <form className="myRaceForm" onSubmit={e=>{
   e.preventDefault()
   const f=new FormData(e.currentTarget)
   save({name:custom?f.get('name').trim():race.name,race_day:f.get('date'),division:division==='other'?f.get('detail').trim():division})
 }}>
 <fieldset disabled={busy}>
 {race.name&&<label>대회<select value={custom?'custom':'common'} onChange={e=>choose(e.target.value==='custom')}>
 <option value="common">{race.name}</option><option value="custom">다른 대회 직접 입력</option></select></label>}
 {custom&&<label>대회명<input name="name" required maxLength={80} defaultValue={mine?.name===race.name?'':mine?.name}/></label>}
 <label>출전일
 {!custom&&span<=30?<select name="date" required defaultValue={mine?.name===race.name?mine.race_day:''}>
 <option value="">출전일 선택</option>
 {Array.from({length:span+1},(_,i)=>new Date(Date.parse(race.race_day)+i*86400000).toISOString().slice(0,10)).map(d=>
 <option key={d} value={d} disabled={d<day}>{when(d)}</option>)}
 </select>:<input type="date" name="date" required min={custom?day:[day,race.race_day].sort().pop()} max={custom?'9999-12-31':race.end_day} defaultValue={mine?.race_day||''}/>}</label>
 <label>출전 종목<select required value={division} onChange={e=>set(e.target.value)}>
 <option value="">종목 선택</option>{divisions.map(x=><option key={x}>{x}</option>)}<option value="other">직접 입력</option></select></label>
 {division==='other'&&<label>종목명<input name="detail" required maxLength={60} defaultValue={mine&&!divisions.includes(mine.division)?mine.division:''}/></label>}
 <div className="nrRow"><button type="button" onClick={close}>취소</button><button className="nrPrimary">내 대회 저장</button></div>
 {mine&&<button className="raceLink" type="button" onClick={()=>{if(window.confirm('개인 출전 정보를 지우고 기본 일정으로 돌아갈까요?'))save(null)}}>기본 일정으로 돌아가기</button>}
 </fieldset></form>
}

function RaceCard({day,sample}){
 const [editing,edit]=useState(false)
 const [busy,wait]=useState(false)
 const [warning,warn]=useState('')
 const {race,mine,setMine,failed,reload}=useRace(sample)
 const record=mine||race
 const days=record?.race_day?Math.round((Date.parse(record.race_day)-Date.parse(day))/86400000):null
 const range=!mine&&race?.end_day&&race.end_day!==race.race_day
 async function save(value){
   if(busy)return
   if(value&&(!value.name||!value.division||!value.race_day||value.race_day<day)){warn('대회명, 출전일과 종목을 확인해 주세요.');return}
   wait(true);warn('')
   try{
     if(sample){sample.mine=value;setMine(value)}
     else{
       const op=value?supabase.from(personal).upsert(value,{onConflict:'uid'}):supabase.from(personal).delete().eq('uid',mine.uid)
       const {data,error}=await op.select(personalFields).single()
       if(error||!data)throw error
       setMine(value?data:null)
     }
     edit(false)
   }catch{warn('저장하지 못했습니다. 다시 시도해 주세요.')}
   finally{wait(false)}
 }
 return <section className="homeRace">
 {failed?<button onClick={reload}>대회 다시 불러오기</button>:!race?<p>불러오는 중…</p>:<>
 <div className="raceTop"><div>
 <small>{mine?'내 출전 대회':'목표 대회'}</small>
 <h2>{record.name||'대회 일정 미정'}</h2>
 {record.name&&<p>{record.race_day.slice(0,4)}년 {when(record.race_day)}{range?' – '+when(race.end_day):''}</p>}
 {mine&&<b>{mine.division}</b>}
 </div>
 {days!==null&&<div className="raceCount">{range&&days>=0&&<small>개막까지</small>}
 <strong>{days===0?'D-DAY':days>0?'D-'+days:range&&day<=race.end_day?'진행 중':'대회 종료'}</strong></div>}
 </div>
 {editing?<RaceEditor {...{race,mine,day,busy,save}} close={()=>{edit(false);warn('')}}/>:
 <button className="raceLink" onClick={()=>edit(true)}>{mine?'출전 정보 수정':'내 대회 설정'} ›</button>}
 {warning&&<p role="alert">{warning}</p>}</>}
 </section>
}

export default function RunningHome({sample,day,wk,goal,pct,plans,list,navigate}){
 const next=plans.filter(x=>x.date>=day&&(!x.season||!list.some(e=>(e.scheduled27||e.day)===x.date&&e.rpe&&(e.source27||e.session27)))).sort((a,b)=>a.date.localeCompare(b.date))
 const logged=list.filter(x=>!x.source27&&!x.session27&&x.day===day).length
 const upcoming=next.filter(x=>x.date===day)[logged]||next.find(x=>x.date>day)
 const current=upcoming?.date===day
 const split=goal?.runs>0&&goal.runs<=12&&!goal?.meters
 return <div className="nr nr-home">
  <h2 className="clubTitle">나의 NTAC</h2>
  <div className="runOverview">
   <section className="homeNext clubHero">
    <h3>{current?'오늘의 훈련':'다음 훈련'}{upcoming&&!current&&<small>{when(upcoming.date)}</small>}</h3>
    {upcoming?<><h2>{upcoming.sessionType||upcoming.title}</h2>
      {upcoming.sessionType&&upcoming.title&&upcoming.title.toUpperCase()!==upcoming.sessionType.toUpperCase()&&<p>{upcoming.title}</p>}
      {upcoming.target&&<p>{upcoming.target}</p>}</>:<p>예정된 러닝이 없습니다.</p>}
    <button className="nrPrimary" onClick={()=>navigate("training",upcoming?.date)}>{current?"훈련 시작":upcoming?"훈련 보기":"훈련 캘린더"} <span aria-hidden="true">→</span></button>
   </section>
   <section className="homeWeek">
    <div className="overviewHead"><h3>이번 주 러닝</h3><b>{wk.runs}{goal?.runs>0?' / '+goal.runs:''}회</b></div>
    {pct!=null&&(split?<div className="clubSegments" role="img" aria-label={`주간 목표 달성률 ${pct}%`}>
     {Array.from({length:goal.runs},(_,i)=><i key={i} className={i<wk.runs?'filled':''}/>)}
    </div>:<progress aria-label="주간 목표 달성률" value={pct} max="100"/>)}
    <div className="overviewHead clubTotals">
     <strong>{km(wk.meters)}{goal?.meters>0&&<small> / {km(goal.meters)}</small>} km</strong>
     <strong>{Math.floor(wk.seconds/60)}분{wk.seconds%60>0?` ${Math.floor(wk.seconds%60)}초`:''}</strong>
     <button onClick={()=>navigate('stats')}>통계 보기 ›</button>
    </div>
    {goal?.task&&<p>{goal.task}</p>}
   </section>
   <RaceCard sample={sample} day={day}/>
  </div>
 </div>
}
