import {useState,useEffect,useRef} from 'react'
import {supabase} from './lib/supabase.js'
import './NtacArcade.css'

const periods={week:'이번 주',month:'이번 달',season:'시즌 전체'}
const modes={
 rate:['훈련 수행률','배정된 필수 훈련 중 완료한 비율입니다. 워치 없이 RPE만 저장해도 인정해요. 개인 러닝과 선택 조깅은 제외합니다. 월간은 월요일 기준으로 주차를 묶어요.'],
 meters:['누적 거리','운동일 기준으로 개인 러닝과 훈련을 합산해요. 워치와 직접 입력한 거리만 포함하고 예상 거리는 제외합니다.'],
 streak:['연속 달성','시즌 중 필수 훈련을 모두 마친 연속 주차입니다. 진행 중인 주는 일요일이 지나기 전까지 기존 기록이 유지돼요.'],
 gain:['페이스 향상률','기간 내 최신 30분 TT와 최소 7일 전의 기준 TT를 비교해요. 기간 시작 전 가장 최근 기록을 우선하고, 없으면 기간 내 첫 기록을 써요. km당 시간이 300초에서 285초로 줄면 +5%입니다.']
}
function standings(rows,key){
 const list=rows.map(r=>({...r,value:key==='rate'?(r.goal?r.done/r.goal:null):r[key]}))
 .filter(r=>r.value!=null).sort((a,b)=>b.value-a.value||a.nick.localeCompare(b.nick,'ko'))
 let rank=0
 return list.map((r,i)=>{
  if(!i||r.value!==list[i-1].value)rank=i+1
  const v=r.value
  const label=key==='rate'?Number((v*100).toFixed(1))+'%':key==='meters'?(v/1000).toLocaleString('ko-KR',{maximumFractionDigits:3})+' km':key==='streak'?v+'주':(v>0?'+':'')+v.toFixed(1)+'%'
  return {...r,rank,label}
 })
}
function Cup(){
 return <svg className="cup27" viewBox="0 0 24 23" shapeRendering="crispEdges" aria-hidden="true">
  <path fill="#ffad43" d="M2 4h20v5h-2v2h-3v-2h2V6H5v3h2v2H4V9H2zM6 3h12v9h-2v2h-2v4h4v2H6v-2h4v-4H8v-2H6z"/>
  <path fill="#ffdf75" d="M5 2h14v2h-2v7h-2v2H9v-2H7V4H5zM11 14h2v4h-2zM6 18h12v1H6z"/>
  <path fill="#fff6cd" d="M6 2h9v1H6zM7 4h2v6H7z"/>
  <path fill="#87512c" d="M11 5h2v5h1v1h-4v-1h1V7h-1V6h1zM5 20h14v2H5z"/>
  <path fill="#78f5bf" d="M1 12h1v1h1v1H2v1H1v-1H0v-1h1zM21 0h1v1h1v1h-1v1h-1V2h-1V1h1zM20 16h2v2h-2z"/>
 </svg>
}
export default function NtacArcade({navigate}){
 const [span,period]=useState('week'),[key,mode]=useState('rate')
 const [data,set]=useState(null),[error,warn]=useState(''),[busy,wait]=useState(true)
 const seq=useRef(0)
 async function load(periodKey,op='read',nickname=null){
  const id=++seq.current
  wait(true);warn('')
  try{
   const {data:r,error:e}=await supabase.rpc('ntac_arcade27',{span:periodKey,op,nickname})
   if(id!==seq.current)return
   if(e)throw e
   set(r);period(periodKey)
  }catch(e){if(id===seq.current)warn(e.code==='P0001'?e.message:'조회에 실패했습니다. 다시 시도해 주세요.')}
  finally{if(id===seq.current)wait(false)}
 }
 useEffect(()=>{load('week');return ()=>{seq.current++}},[])
 const rows=standings(data?.rows||[],key),mine=rows.find(r=>r.mine)
 const ready=data?.state==='ready',joined=ready||data?.state==='early'
 const title=modes[key][0]
 return <div className="arc27" aria-busy={busy}>
  <div className="panel27 cab27">
   <Cup/><div className="mono27">NTAC / ARCADE 27</div><h2>러닝 리더보드</h2>
   {ready?<><div className="mono27">MY RANK · {data.nick}</div>
   <div className="row27" aria-live="polite"><strong className="score27">{mine?'#'+mine.rank+' / '+rows.length:'기록 대기'}</strong><strong>{title} {mine?.label}</strong></div></>:<p>인천 HYROX · 19주 챌린지</p>}
  </div>
  {error&&<div role="alert" className="panel27">{error}<button disabled={busy} onClick={()=>load(span)}>다시 조회</button></div>}
  {!data&&busy&&<p>순위 불러오는 중…</p>}
  {data?.state==='inactive'&&<p>NTAC 배정 멤버만 참여할 수 있어요.</p>}
  {data?.state==='consent'&&<div className="panel27"><h3>러닝 기록을 먼저 활성화해 주세요</h3><p>마이에서 러닝 기록 처리에 동의한 뒤 리더보드에 참여할 수 있어요.</p><button onClick={()=>navigate('my')}>마이로 이동</button></div>}
  {data?.state==='invite'&&<form className="panel27" onSubmit={e=>{e.preventDefault();load(span,'join',new FormData(e.currentTarget).get('nick'))}}>
   <h3>이번 시즌, 함께 달려요</h3><p>주 2회 중 2회와 주 4회 중 4회는 모두 100%로 공동 순위예요.</p>
   <label>공개 닉네임<input required name="nick" minLength={2} maxLength={12} placeholder="한글 · 영문 · 숫자 · 밑줄 2~12자"/></label>
   <label className="opt27"><input type="checkbox" required/><span>닉네임과 이번 시즌의 수행 횟수·목표, 누적 거리, 연속 달성, 페이스 향상률을 NTAC 참여자에게 공개하고, 향상률 계산을 위해 현재와 이후의 30분 TT를 참여 기간 동안 보관하는 데 동의합니다. (선택)</span></label>
   <p>참여하지 않아도 훈련할 수 있어요. 나가면 순위와 리더보드용 TT 이력만 삭제됩니다.</p>
   <button className="join27" disabled={busy}>리더보드 참여하기</button>
  </form>}
  {data?.state==='early'&&<div className="panel27"><strong>{data.nick} 님, 참여 완료!</strong><p>1월 4일부터 순위가 열립니다. 첫 주 필수 훈련을 모두 완료하고 연속 달성을 시작하세요.</p></div>}
  {joined&&<>
   <div className="tabs27 metrics27" role="group" aria-label="순위 종목">{Object.entries(modes).map(([id,[name]])=><button key={id} disabled={busy} aria-pressed={key===id} onClick={()=>mode(id)}>{name}</button>)}</div>
   {key!=='streak'&&<div className="tabs27" role="group" aria-label="집계 기간">{Object.entries(periods).map(([id,name])=><button key={id} disabled={busy} aria-pressed={span===id} onClick={()=>load(id)}>{name}</button>)}</div>}
   <section className="panel27">
    <div className="row27"><h3>{title}</h3><span className="mono27">{key==='streak'?'시즌 연속 기록':ready?data.start.slice(5)+' ~ '+data.end.slice(5):'01.04 START'}</span></div>
    <p>{modes[key][1]}</p>
    {ready&&!rows.length&&<p>{key==='gain'?'비교 가능한 기록이 없어요. 마이에서 30분 TT를 등록해 주세요.':'아직 집계할 기록이 없어요.'}</p>}
    {rows.map(r=><div className={'place27'+(r.mine?' mine27':'')} key={r.nick}>
     <span className="rank27" style={{color:['','#ffda75','#d2ddec','#f7aa75'][r.rank]||'inherit'}}>{r.rank}</span>
     <div><b>{r.nick}{r.mine?' · 나':''}</b>{key==='rate'&&<><small> {r.done}/{r.goal}회</small><div className="bar27"><i style={{width:r.value*100+'%'}}/></div></>}</div>
     <b>{r.label}</b>
    </div>)}
   </section>
   <details className="panel27"><summary>참여 관리 · {data.nick}</summary>
    <p>동점은 공동 순위예요. 시즌은 1월 4일~5월 16일이며 시간은 서울 기준입니다.</p>
    <button disabled={busy} onClick={()=>{if(window.confirm('순위와 리더보드용 TT 이력을 삭제할까요? 원본 운동 기록은 유지됩니다.'))load(span,'leave')}}>리더보드 나가기</button>
   </details>
  </>}
 </div>
}
