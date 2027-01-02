import {useEffect,useRef,useState} from 'react'
import {supabase} from './lib/supabase.js'
import {fmt,index27,start27,title27} from './season27.mjs'

const clock=s=>s==null?'미입력':Math.floor(s/60)+':'+String(s%60).padStart(2,'0')+'/km'
const status=s=>s==='approved'?'승인 완료':'승인 대기'
const fallbackMonday=today=>new Date(Date.parse(start27)+Math.max(0,Math.min(18,index27(today)))*604800000).toISOString().slice(0,10)
async function loadMemberData(body={}){
  const {data,error}=await supabase.functions.invoke('ntac-season27-admin',{body})
  if(error||!data)throw error||new Error('empty response')
  return data
}
function Setup({value}){
  if(!value)return <p>저장된 설정이 없습니다.</p>
  const items=[
    ['주간 목표',value.freq+'회'],['추천 레벨',value.recommended],['선택 레벨',value.selected||'추천 자동 적용'],
    ['적용 레벨',value.applied],['30분 TT',clock(value.ttPace)+(value.ttSource==='프로필 기준 TT'?' · 프로필':'')],['훈련 기준',value.ttPace&&!value.rpeOnly?'TT 기반':'RPE 기반'],
    ['최근 4주 러닝',value.ttPace&&!value.days&&!value.mins&&!value.longest?'미입력 / 0일':value.days+'일'],['주간 러닝 시간',value.ttPace&&!value.days&&!value.mins&&!value.longest?'미입력 / 0분':value.mins+'분'],
    ['최장 연속 러닝',value.ttPace&&!value.days&&!value.mins&&!value.longest?'미입력 / 0분':value.longest+'분'],['역치·변속주 경험',value.experienced?'있음':'없음']
  ]
  return <><dl className="seasonMemberValues27">{items.map(([key,text])=><div key={key}><dt>{key}</dt><dd>{text}</dd></div>)}</dl>
    {value.cPending&&<p>Lv.4 C 확장 후보 · 코치 승인 전 B 적용</p>}
    <small>적용 시작일: {value.effective}</small></>
}
export default function SeasonMembers27(){
  const [roster,setRoster]=useState(null),[selected,select]=useState(''),[weeks,setWeeks]=useState([]),[monday,setMonday]=useState('')
  const [query,setQuery]=useState(''),[filter,setFilter]=useState('all'),[detail,setDetail]=useState(null)
  const [busy,wait]=useState(true),[detailBusy,waitDetail]=useState(false),[error,setError]=useState(''),[detailError,setDetailError]=useState('')
  const generation=useRef(0),detailGeneration=useRef(0)
  const refresh=async()=>{
    const id=++generation.current
    wait(true);setError('');setDetail(null);detailGeneration.current++
    try{
      const r=await loadMemberData()
      if(id!==generation.current)return
      setRoster(r.roster);setWeeks(r.weeks);setMonday(m=>r.weeks.some(w=>w.monday===m)?m:fallbackMonday(r.today))
      select(s=>r.roster.some(p=>p.uid===s)?s:r.roster[0]?.uid||'')
    }catch{if(id===generation.current)setError('회원 목록을 불러오지 못했습니다. 다시 시도해 주세요.')}
    finally{if(id===generation.current)wait(false)}
  }
  useEffect(()=>{refresh();return()=>{generation.current++;detailGeneration.current++}},[])
  useEffect(()=>{
    if(!selected||!monday||busy)return
    const id=++detailGeneration.current
    setDetail(null);setDetailError('');waitDetail(true)
    loadMemberData({uid:selected,monday}).then(r=>{if(id===detailGeneration.current)setDetail(r)})
      .catch(()=>{if(id===detailGeneration.current)setDetailError('회원의 배정 과제를 불러오지 못했습니다.')})
      .finally(()=>{if(id===detailGeneration.current)waitDetail(false)})
    return()=>{detailGeneration.current++}
  },[selected,monday,busy])
  const filtered=(roster||[]).filter(p=>(filter==='all'||p.status===filter)&&(p.name||'이름 미등록').toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
  const counts={approved:(roster||[]).filter(p=>p.status==='approved'&&p.role!=='owner').length,owners:(roster||[]).filter(p=>p.status==='approved'&&p.role==='owner').length,pending:(roster||[]).filter(p=>p.status==='pending').length}
  return <section className="seasonMembers27" aria-label="회원별 초기 설정과 과제">
    <div className="seasonMemberOverview27">
      <span>승인 회원 <b>{counts.approved}명</b></span><span>운영자 <b>{counts.owners}명</b></span><span>대기 <b>{counts.pending}명</b></span>
      <button type="button" disabled={busy} onClick={refresh}>{busy?'조회 중…':'회원 갱신'}</button>
    </div>
    <p className="seasonMemberHelp27">개인별 러닝 설정과 공개된 주차의 기본 배정 과제를 확인합니다. 개인 운동 기록은 기존 공유 동의를 따릅니다.</p>
    {error&&<p role="alert">{error}</p>}
    {roster&&<div className="seasonMemberControls27">
      <label>이름 검색<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="회원 이름"/></label>
      <label>참여 상태<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">전체</option><option value="approved">승인 완료</option><option value="pending">승인 대기</option></select></label>
    </div>}
    <div className="seasonMemberLayout27">
      <div className="seasonMemberList27" aria-label="참여 회원">
        {busy&&!roster?<p role="status">회원 목록 조회 중…</p>:filtered.length?filtered.map(p=>
          <button type="button" key={p.uid} aria-pressed={selected===p.uid} className="seasonMemberRow27" onClick={()=>select(p.uid)}>
            <span><strong>{p.name||'이름 미등록'}</strong><small>{p.role==='owner'?'관리자 · ':''}{status(p.status)}</small></span>
            <span><b>{p.latest?.applied||'설정 없음'}</b><small>주 {p.latest?.freq??'–'}회</small></span>
          </button>):<p>해당 회원이 없습니다.</p>}
      </div>
      <div className="seasonMemberDetail27" aria-busy={detailBusy}>
        {detailBusy&&<p role="status">선택한 회원의 과제 조회 중…</p>}
        {detailError&&<p role="alert">{detailError} <button type="button" onClick={refresh}>다시 시도</button></p>}
        {detail&&<><div className="seasonMemberTitle27"><h3>{detail.person.name||'이름 미등록'}</h3><span>{status(detail.person.status)}</span></div>
          <details open key={detail.person.uid+'-initial'}><summary>최초 저장된 설정</summary><Setup value={detail.person.initial}/></details>
          {detail.person.status==='approved'&&<details open key={detail.person.uid+'-current'}><summary>최근 저장 설정</summary><Setup value={detail.person.latest}/></details>}
          <h4>개인별 주차 배정</h4>
          {detail.person.status==='pending'?<p>참여 승인 후 공개된 프로그램을 확인할 수 있습니다.</p>:<>
            <label>확인할 주차<select value={monday} onChange={e=>setMonday(e.target.value)}>{weeks.map(w=><option key={w.monday} value={w.monday}>{title27(index27(w.monday))} · {w.monday} · {w.active?'공개':'미공개'}</option>)}</select></label>
            {detail.weekPublished&&detail.person.active&&<p>{detail.person.active.applied} · 주 {detail.person.active.freq}회 · 총 {fmt(detail.sessions.reduce((s,x)=>s+(x.optional?0:x.duration),0))}</p>}
            {!detail.weekPublished?<p>아직 공개되지 않은 주차입니다.</p>:detail.sessions.length?detail.sessions.map(x=>
              <details key={x.date} className="seasonMemberSession27"><summary><span>{x.date.slice(5)} · {x.title}{x.optional?' (선택)':''}</span><small>{x.target}</small></summary>
                <p>{x.keyPoint}</p>{x.sections.map(s=><div key={s.title}><b>{s.title}</b>{s.items.map((v,j)=><p key={j}>{v}</p>)}</div>)}</details>
            ):<p>이 주차에 배정된 세션이 없습니다.</p>}
            <p className="seasonMemberHelp27">회원과 동일한 배정 모델 기준입니다. 회원이 앱에서 일시적으로 선택한 날짜별 강도는 포함되지 않습니다.</p>
          </>}
          <small>운동 기록 공유 {detail.person.shared?'설정 켜짐':'비공개'} · 실측 기록 원본은 이 화면에 나오지 않습니다.</small>
        </>}
      </div>
    </div>
  </section>
}
