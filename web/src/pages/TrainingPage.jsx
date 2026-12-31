import {names} from '../season27.mjs'
import {shift,km,pace,period} from '../runMetrics.mjs'
import {getRunTrainerProgram} from '../runTrainer/runTrainerPrograms.js'

function Interval({row:r}){
 return <div className={'interval27'+(r.phase==='Recovery'?' rest27':'')}>
   <div><strong>{r.phase}</strong><span>{r.interval}</span><small>{r.target}</small></div>
   {r.band&&<div className="band27"><span>{r.band.pace} <small>/km</small></span><span>{r.band.speed} <small>km/h</small></span></div>}
 </div>
}
const weekdays=['월','화','수','목','금','토','일']
export default function TrainingPage({day,today,entries,plans,select,start,setIntensity,limit,children,logActivity}){
  const {start:first,end:last}=period(day,day,'월')
  const offset=(new Date(first).getUTCDay()+6)%7
  const next=shift(last,1),previous=shift(first,-1)
  const selected=plans.filter(x=>x.date===day)
  const records=entries.filter(x=>(x.scheduled27||x.day)===day)
  const cells=Math.ceil((offset+Number(last.slice(-2)))/7)*7
  const label=d=>Number(d.slice(5,7))+'월 '+Number(d.slice(8))+'일 ('+weekdays[(new Date(d).getUTCDay()+6)%7]+')'
  return <div className="training-calendar-page runCalendar">
    <section className="calendar-month-card">
      <div className="calendar-month-head">
        <div><small>{new Date(first).toLocaleString('en-US',{month:'long',timeZone:'UTC'}).toUpperCase()}</small>
         <h3>{first.slice(0,4)}년 {Number(first.slice(5,7))}월</h3></div>
        <div className="calendar-month-navigation">
         <button type="button" disabled={first<='2020-01-01'} onClick={()=>select(previous.slice(0,7)+'-01')} aria-label="이전 달">‹</button>
         <button type="button" className="calendar-today-button" onClick={()=>select(today)}>오늘</button>
         <button type="button" disabled={next>limit} onClick={()=>select(next)} aria-label="다음 달">›</button>
        </div>
      </div>
      <div className="calendar-legend"><span><i className="calendar-legend-dot run"/>러닝 일정</span><span><i className="calendar-legend-dot completed"/>기록 있음</span></div>
      <div className="calendar-weekdays">{weekdays.map(w=><span key={w}>{w}</span>)}</div>
      <div className="training-calendar-grid">
       {Array.from({length:cells},(_,i)=>{
          const date=shift(first,i-offset)
          if(date<first||date>last)return <div key={date} className="training-calendar-day empty"/>
          const planned=plans.some(x=>x.date===date)
          const logged=entries.some(x=>(x.scheduled27||x.day)===date)
          return <button key={date} type="button" aria-label={label(date)+(planned?' 러닝 일정':'')+(logged?' 기록 있음':'')}
            className={['training-calendar-day',date===day?'selected':'',date===today?'today':'',planned?'has-event':'',logged?'completed':''].join(' ')}
            aria-pressed={date===day} aria-current={date===today?'date':undefined} disabled={date>limit} onClick={()=>select(date)}>
            <span className="calendar-date-number">{i-offset+1}</span>
            <span className="calendar-event-dots">{planned&&<i className="calendar-event-dot run"/>}</span>
            {logged&&<span className="calendar-complete-mark">✓</span>}
          </button>
       })}
      </div>
    </section>
    <section className="selected-training-section" aria-live="polite">
     <div className="selected-training-head"><div><h3>{label(day)}</h3></div>
       {selected.length>0&&<span>러닝 {selected.length}개</span>}</div>
     {selected.length>0&&logActivity&&(day<=today?
       <button type="button" className="logJump" onClick={logActivity}>{records.length?'활동 추가하기':'운동 기록 입력'}</button>:
       <p className="logHint">{Number(day.slice(5,7))}월 {Number(day.slice(8))}일부터 거리·시간·RPE를 기록할 수 있어요.</p>)}
     {selected.map(x=><article className="calendar-program-card runSlot" key={x.eventId}>
        {!x.season&&<small>{x.sessionType||'RUN'}</small>}<h3>{x.title}</h3>
        {x.season?<><p>{x.level<0?'적응':names[x.level]} · {x.summary}</p>
         {x.adjustable&&<div className="effortChoice" aria-label="오늘의 훈련 강도">
         {[-1,0,...(x.canPush?[1]:[])].map(v=><button key={v} type="button" aria-pressed={v===x.intensity} onClick={()=>setIntensity(day,v)}>{['가볍게','기본','강하게'][v+1]}</button>)}</div>}
         <aside className="point27"><b>KEY POINT</b><span>{x.keyPoint}</span></aside>
         </>:<p>{x.description||x.subtitle} {x.target}</p>}
        {(x.sections||[]).map((s,i)=><div className="runPhase" key={i}><b>{s.title}</b>{s.label&&<span className="roundCount27">{s.label}</span>}
          {s.rounds?.length?<>{s.rounds.map(g=><div key={g.num} className="roundPair27">
            {!s.compact&&<small>ROUND {g.num}</small>}
            {g.rows.map(r=><Interval key={r.phase} row={r}/>)}
          </div>)}{s.note&&<div className="roundNote27">{s.note}</div>}</>:s.rows?s.rows.map((r,j)=><Interval row={r} key={j}/>):(s.items||[]).map((line,j)=><p key={j}>{typeof line==='string'?line:line?.text}</p>)}</div>)}
        {x.season&&x.trainer.steps[1].source&&<small className="source27">{x.trainer.steps[1].source} · 컨디션에 맞춰 범위 안에서 조절하세요.</small>}
        {getRunTrainerProgram(x.runTrainerKey,x)&&<button className="nrPrimary" type="button" onClick={()=>start({...x,id:x.sessionId})}>런트레이너 시작</button>}
     </article>)}
     {!children&&!selected.length&&!records.length&&<p>등록된 러닝 일정이 없습니다.</p>}
     {records.map(e=><div className="nrLine" key={e.id}><span>{e.source27==='plan'?'예상 거리':e.source27==='watch'?'워치 실측':e.kind==='out'?'야외':e.kind==='in'?'트레드밀':'러닝'}</span><b>{km(e.meters)} km</b><span>{pace(e)} /km</span></div>)}
     {children}
    </section>
  </div>
}