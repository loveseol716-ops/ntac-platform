import {useEffect,useState} from 'react'
import {supabase} from './lib/supabase.js'
import {fmt,index27,start27,title27} from './season27.mjs'
import './Season27.css'

const clock=s=>s==null?'미입력':Math.floor(s/60)+':'+String(s%60).padStart(2,'0')+'/km'
const status=s=>s==='approved'?'승인 완료':'승인 대기'
const fallbackMonday=today=>new Date(Date.parse(start27)+Math.max(0,Math.min(18,index27(today)))*604800000).toISOString().slice(0,10)
export async function loadMemberData(body={}){
  const {data,error}=await supabase.functions.invoke('ntac-season27-admin',{body})
  if(error||!data)throw error||new Error('empty response')
  return data
}
function Setup({value}){
  if(!value)return <p>저장된 설정이 없습니다.</p>
  const items=[
    ['초기 설정 확인',value.setupReviewRequired?'재확인 필요':value.setupConfirmedAt?(value.setupMethod==='tt'?'완료 · TT':'완료 · 설문'):'기존 설정 (확인 이력 없음)'],
    ['주간 훈련 횟수',value.freq+'회'],['추천 레벨',value.recommended],['선택 레벨',value.selected||'추천 자동 적용'],
    ['적용 레벨',value.applied],['30분 TT',clock(value.ttPace)+(value.ttSource==='프로필 기준 TT'?' · 프로필':'')],['훈련 기준',value.ttPace&&!value.rpeOnly?'TT 기반':'RPE 기반'],
    ['최근 4주 러닝',value.ttPace&&!value.days&&!value.mins&&!value.longest?'미입력 / 0일':value.days+'일'],['주간 러닝 시간',value.ttPace&&!value.days&&!value.mins&&!value.longest?'미입력 / 0분':value.mins+'분'],
    ['최장 연속 러닝',value.ttPace&&!value.days&&!value.mins&&!value.longest?'미입력 / 0분':value.longest+'분'],['역치·변속주 경험',value.experienced?'있음':'없음']
  ]
  return <><dl className="seasonMemberValues27">{items.map(([key,text])=><div key={key}><dt>{key}</dt><dd>{text}</dd></div>)}</dl>
    {value.cPending&&<p>Lv.4 C 확장 후보 · 코치 승인 전 B 적용</p>}
    <small>적용 시작일: {value.effective}</small></>
}
export default function SeasonMembers27({uid,snapshot}){
  const person=snapshot.roster.find(p=>p.uid===uid)
  const weeks=snapshot.weeks
  const [chosenMonday,setMonday]=useState(()=>fallbackMonday(snapshot.today))
  const monday=weeks.some(w=>w.monday===chosenMonday)?chosenMonday:weeks[0]?.monday
  const [attempt,retry]=useState(0),[result,setResult]=useState(null)
  const detail=result?.uid===uid&&result?.monday===monday&&result?.attempt===attempt&&result?.snapshot===snapshot?result.data:null
  const error=result?.uid===uid&&result?.monday===monday&&result?.attempt===attempt&&result?.snapshot===snapshot?result.error:null
  useEffect(()=>{
    if(!person||!monday)return
    let live=true
    loadMemberData({uid,monday}).then(data=>{if(live)setResult({uid,monday,attempt,snapshot,data})})
      .catch(()=>{if(live)setResult({uid,monday,attempt,snapshot,error:'개인 훈련 현황을 불러오지 못했습니다.'})})
    return()=>{live=false}
  },[uid,monday,person,attempt,snapshot])
  if(!person)return <p>인천 HYROX 시즌 신청 내역 또는 저장된 러닝 설정이 없습니다.</p>
  return <section className="seasonMembers27" aria-label="개인 훈련 현황">
    <div className="seasonMemberDetail27" aria-busy={!detail&&!error&&!!monday}>
      <div className="seasonMemberTitle27"><h3>{person.name||'이름 미등록'}</h3><span>{status(detail?.person.status||person.status)}</span></div>
      {(detail?.person.status||person.status)==='approved'&&<label>확인할 주차
        <select value={monday||''} onChange={e=>setMonday(e.target.value)}>{weeks.map(w=><option key={w.monday} value={w.monday}>{title27(index27(w.monday))} · {w.monday} · {w.active?'공개':'미공개'}</option>)}</select>
      </label>}
      {!detail&&!error&&monday&&<p role="status">개인 훈련 현황 조회 중…</p>}
      {!monday&&<p>시즌 주차 정보가 없습니다. 회원 목록을 새로고침해 주세요.</p>}
      {error&&<p role="alert">{error} <button type="button" onClick={()=>retry(a=>a+1)}>다시 시도</button></p>}
      {detail&&<>
        <details open key={uid+'-initial'}><summary>최초 저장된 설정</summary><Setup value={detail.person.initial}/></details>
        {detail.person.status==='approved'&&<details open key={uid+'-current'}><summary>최근 저장 설정</summary><Setup value={detail.person.latest}/></details>}
        <h4>개인별 러닝 프로그램</h4>
        {detail.person.status==='pending'?<p>참여 승인 후 공개된 프로그램을 확인할 수 있습니다.</p>:<>
          {detail.weekPublished&&detail.person.active&&<p>{detail.person.active.applied} · 주 {detail.person.active.freq}회 · 총 {fmt(detail.sessions.reduce((s,x)=>s+(x.optional?0:x.duration),0))}</p>}
          {!detail.weekPublished?<p>아직 공개되지 않은 주차입니다.</p>:detail.sessions.length?detail.sessions.map(x=>
            <details key={x.date} className="seasonMemberSession27"><summary><span>{x.date.slice(5)} · {x.title}{x.optional?' (선택)':''}</span><small>{x.target}</small></summary>
              <p>{x.keyPoint}</p>{x.sections.map(s=><div key={s.title}><b>{s.title}</b>{s.items.map((v,j)=><p key={j}>{v}</p>)}</div>)}</details>
          ):<p>이 주차에 배정된 세션이 없습니다.</p>}
          <p className="seasonMemberHelp27">회원과 동일한 자동 배정 기준입니다. 앱에서 일시적으로 선택한 날짜별 강도는 포함되지 않습니다.</p>
        </>}
        <small>운동 기록 공유 {detail.person.shared?'설정 켜짐':'비공개'} · 실측 기록 원본은 이 화면에 나오지 않습니다.</small>
      </>}
    </div>
  </section>
}
