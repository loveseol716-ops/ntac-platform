import {forwardRef,useEffect,useImperativeHandle,useState} from 'react'
import {supabase} from './lib/supabase.js'
import {km,clock,pace} from './runMetrics.mjs'

const field={width:'100%',boxSizing:'border-box',minWidth:0,minHeight:44,padding:'8px',fontSize:16,borderRadius:10,color:'inherit',background:'transparent',border:'1px solid currentColor'}
const time=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
export function availableRuns(entries,day){
 return entries.filter(e=>e.day===day&&e.garmin_start27&&!e.source27).sort((a,b)=>Date.parse(a.garmin_start27)-Date.parse(b.garmin_start27))
}
export function manualRun(distance,min,sec){
 const meters=Math.round(Number(distance)*1000),seconds=60*Number(min)+Number(sec)
 if(!Number.isInteger(meters)||meters<1||meters>500000||!Number.isInteger(+min)||+min<0||!Number.isInteger(+sec)||+sec<0||+sec>59||seconds<1||seconds>86400) return null
 return {activity27:'manual',manualMeters:meters,manualSeconds:seconds}
}

export default forwardRef(function RunSource({day,late=false,sample=false},ref){
 const [runs,setRuns]=useState([]),[choice,choose]=useState(null)
 const [distance,kmInput]=useState(''),[min,minutes]=useState(''),[sec,seconds]=useState('')
 const [error,warn]=useState(''),[status,setStatus]=useState('loading'),[version,refresh]=useState(0)
 useEffect(()=>{
  let live=true
  async function read(){
   setStatus('loading')
   try{
    const {data,error}=sample?{data:{}}:await supabase.rpc('ntac_runs',{payload:{day}})
    if(error)throw error
    if(live){setRuns(availableRuns(data.entries||[],day));setStatus('ready')}
   }catch{if(live){setRuns([]);setStatus('error')}}
  }
  read()
  return ()=>{live=false}
 },[day,version,sample])
 const value=choice??(runs.length===1?runs[0].id:runs.length||late||status==='loading'?'':'skip')
 useImperativeHandle(ref,()=>({read(){
  warn('')
  if(value==='manual'){
   const result=manualRun(distance,min,sec)
   if(!result)warn('거리와 시간을 확인해 주세요. 초는 0~59로 입력해 주세요.')
   return result
  }
  if(value==='skip'&&!late)return {activity27:'skip'}
  if(status!=='ready'||!runs.some(r=>r.id===value)){warn('연결할 기록 또는 입력 방식을 선택해 주세요.');return null}
  return {activity27:value}
 }}))
 return <section style={{display:'grid',gap:8,minWidth:0,width:'100%',maxWidth:520,boxSizing:'border-box',gridTemplateColumns:'minmax(0,1fr)',textAlign:'left',margin:'8px 0'}}>
  <strong>러닝 기록 · {day.slice(5).replace('-','.')}</strong>
  <select aria-label="러닝 기록 선택" style={field} value={value} onChange={e=>{choose(e.target.value);warn('')}}>
   <option value="" disabled>기록 선택</option>
   {runs.map(r=><option key={r.id} value={r.id}>Garmin {time.format(new Date(r.garmin_start27))} · {km(r.meters)} km · {clock(r.seconds)} · {pace(r)}/km</option>)}
   {!late&&<option value="skip">연결 없이 완료 · RPE만 입력</option>}
   <option value="manual">직접 입력 · 다른 워치 포함</option>
  </select>
  {value==='manual'?<div style={{display:'grid',gridTemplateColumns:'repeat(3,minmax(0,1fr))',gap:6}}>
   <label>거리(km)<input style={field} type="number" inputMode="decimal" step=".001" min=".001" max="500" value={distance} onChange={e=>kmInput(e.target.value)}/></label>
   <label>분<input style={field} type="number" inputMode="numeric" min="0" max="1440" value={min} onChange={e=>minutes(e.target.value)}/></label>
   <label>초<input style={field} type="number" inputMode="numeric" min="0" max="59" placeholder="0" value={sec} onChange={e=>seconds(e.target.value)}/></label>
  </div>:value==='skip'?<small>통계에 프로그램 예상 거리·시간이 포함돼요. 나중에 실측 기록으로 바꿀 수 있어요.</small>:value&&<small>이 훈련에 해당하는 기록인지 확인해 주세요. 선택한 기록은 한 번만 집계돼요.</small>}
  <button type="button" disabled={status==='loading'} onClick={()=>{setStatus('loading');setRuns([]);choose(null);refresh(v=>v+1)}}>{status==='loading'?'Garmin 조회 중…':status==='error'?'Garmin 조회 실패 · 다시 시도':'Garmin 기록 새로고침 ('+runs.length+')'}</button>
  {error&&<small role="alert">{error}</small>}
 </section>
})
