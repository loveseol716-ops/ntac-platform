import {useState,useEffect,useRef} from 'react'
import {supabase} from './lib/supabase.js'
import {shift,km,clock,pace,score,total,period} from './runMetrics.mjs'
import './RunningHub.css'

const kinds={out:'야외',in:'트레드밀',unknown:'미지정'}
const short=d=>d.slice(5).replace('-','.')
const number=(f,key)=>Number(f.get(key)||0)
const meters=f=>Math.round(number(f,'km')*1000)

export default function RunningHub({profile}){
 const [data,set]=useState(null),[who,target]=useState(profile.id),[day,date]=useState('')
 const [unit,periodTab]=useState('주'),[tab,go]=useState('기록'),[sort,order]=useState('meters')
 const [busy,wait]=useState(false),[error,warn]=useState(''),[msg,say]=useState('')
 const [edit,open]=useState(null),[version,bump]=useState(0)
 const serial=useRef(0)
 const mine=who===profile.id
 async function request(body={},id=who,when=day){
  const seq=++serial.current
  wait(true);warn('');say('')
  try{
   const {data:r,error:e}=await supabase.rpc('ntac_runs',{payload:{who:id,day:when||null,...body}})
   if(seq!==serial.current)return
   if(e)throw e
   set(r);target(id);date(body.day||when||r.today)
   if(body.action){
    say(({save:'기록을 저장했습니다.',delete:'기록을 삭제했습니다.',settings:'공유 설정을 저장했습니다.',withdraw:'러닝 탭 데이터를 삭제했습니다.',goal:'과제를 저장했습니다.',note:'피드백을 저장했습니다.'})[body.action])
    open(null);bump(v=>v+1)
    if(['settings','withdraw','save'].includes(body.action))go('기록')
   }
  }catch(e){
   if(seq===serial.current)warn(e.code==='P0001'?e.message:'저장 또는 조회에 실패했습니다. 입력값과 연결 상태를 확인해 주세요.')
  }finally{if(seq===serial.current)wait(false)}
 }
 useEffect(()=>{request();return()=>{serial.current++}},[])
 const submit=fn=>e=>{e.preventDefault();if(!busy)request(fn(new FormData(e.currentTarget)))}
 function change(id,when){
  open(null);go('기록');set(null);target(id);date(when);request({},id,when)
 }
 if(!data)return <div className="nr"><section>{error||'러닝 기록을 불러오는 중…'}{error&&<button onClick={()=>change(profile.id,'')}>내 기록 다시 열기</button>}</section></div>
 const {today,week,goal,visible,staff,consent}=data
 const list=data.entries||[],wk=total(list,week,shift(week,6)),pct=score(wk,goal)
 const {start,end,chunks}=period(day,week,unit),cur=total(list,start,end)
 const bars=chunks.map(([a,b,label])=>({...total(list,a,b),label}))
 const peak=Math.max(1,...bars.map(b=>b.meters))
 const board=(data.board||[]).filter(b=>b[sort]!=null).sort((a,b)=>b[sort]-a[sort]||a.alias.localeCompare(b.alias))
 const options=mine?['기록','리더보드','설정']:['기록']
 const maxDay=staff?shift(today,360):today
 const move=n=>{const s=period(day,week,unit,n).start;change(who,s)}
 const editingTrainer=edit?.trainer
 return <div className="nr">
 <fieldset disabled={busy}>
 <header><div><small>NTAC / RUNNING</small><h1>러닝</h1></div><button onClick={()=>change(who,'')}>오늘로</button></header>
 {staff&&<label>코치 관리 · 회원 선택
 <select value={who} onChange={e=>change(e.target.value,day)}>
 <option value={profile.id}>내 러닝</option>
 {(data.people||[]).map(p=><option key={p.id} value={p.id}>{p.name||'이름 미등록'} · {p.shared?'기록 공유':'과제 배정'}</option>)}
 </select></label>}
 <div className="nrRow">{options.map(t=><button key={t} aria-pressed={tab===t} onClick={()=>{go(t);open(null);warn('');say('')}}>{t}</button>)}</div>
 {error&&<p role="alert">{error}</p>}{msg&&<p role="status">{msg}</p>}
 {tab!=='설정'&&<div className="nrRow">
 <button aria-label="이전 주" disabled={week<'2020-01-08'} onClick={()=>change(who,shift(week,-7))}>‹</button>
 <label className="nrDate">{week.slice(0,4)} · {short(week)} – {short(shift(week,6))}<input aria-label="조회할 날짜" type="date" value={day} min="2020-01-01" max={maxDay} onChange={e=>{if(e.target.value&&e.target.validity.valid)change(who,e.target.value)}}/></label>
 <button aria-label="다음 주" disabled={shift(week,7)>maxDay} onClick={()=>change(who,shift(week,7))}>›</button></div>}
 {tab==='기록'&&<>
 <section className="nrHero"><small>WEEKLY GOAL · 주간 과제</small>
 <h2>{visible?km(wk.meters)+' km':'기록 비공개'} {visible&&<span>· {wk.runs}회</span>}</h2>
 {goal?.meters||goal?.runs?<><p>목표 {[goal.meters?km(goal.meters)+' km':'',goal.runs?goal.runs+'회':''].filter(Boolean).join(' · ')} {visible&&<b>　{pct}%</b>}</p>
 {visible&&<progress max="100" value={pct}/>}<p>{goal.task}</p></>:<p>이번 주에 배정된 과제가 없습니다.</p>}
 {goal?.feedback&&<div className="nrNote"><b>코치 피드백</b><p>{goal.feedback}</p></div>}
 {mine&&<button className="nrAdd" onClick={()=>consent?open({day:day>today?today:day}):go('설정')}>{consent?'＋ 러닝 기록하기':'러닝 기록 시작하기'}</button>}
 </section>
 {mine&&consent&&edit&&<section key={edit.id||editingTrainer||'new'}><h3>{edit.id?'기록 수정':'러닝 기록'}</h3>
 <form onSubmit={submit(f=>({action:'save',id:edit.id,day:f.get('day'),kind:f.get('kind'),meters:meters(f),seconds:60*number(f,'min')+number(f,'sec'),rpe:number(f,'rpe')||null,trainer:edit.trainer||null}))}>
 {editingTrainer&&<p>러닝 트레이너 연동 · {edit.program_name||'완료 세션'}</p>}
 <label>운동일<input type="date" name="day" required min="2020-01-01" max={today} readOnly={!!editingTrainer} defaultValue={edit.day}/></label>
 <label>장소<select name="kind" defaultValue={edit.kind||'out'}>{Object.entries(kinds).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
 <div className="nrRow"><label>거리 (km)<input name="km" type="number" min=".001" max="500" step=".001" required defaultValue={edit.meters?edit.meters/1000:''}/></label>
 <label>시간 (분)<input name="min" type="number" min="0" max="1440" required defaultValue={edit.seconds?Math.floor(edit.seconds/60):''}/></label>
 <label>초<input name="sec" type="number" min="0" max="59" defaultValue={(edit.seconds||0)%60}/></label></div>
 <label>운동 강도 · RPE (선택)<input name="rpe" type="number" min="1" max="10" placeholder="1 – 10" defaultValue={edit.rpe||''}/></label>
 <div className="nrRow"><button type="button" onClick={()=>open(null)}>취소</button><button className="nrPrimary">저장</button></div></form></section>}
 {mine&&consent&&!edit&&data.trainer?.length>0&&<details><summary>완료한 러닝 트레이너 기록 불러오기</summary><p>최근 40개 미연결 세션입니다. 실제 거리와 시간을 입력하면 통계에 반영됩니다.</p>
 {data.trainer.map(t=><button key={t.id} onClick={()=>open({...t,trainer:t.id,id:null,rpe:t.actual_rpe})}>{t.day} · {t.program_name} ＋</button>)}</details>}
 {staff&&<details key={who+week+version} open={!mine}><summary>주간 과제 및 코칭</summary>
 <form onSubmit={submit(f=>({action:'goal',meters:meters(f),runs:number(f,'runs'),task:f.get('task')}))}>
 <p>{short(week)} – {short(shift(week,6))} · 둘 중 하나만 설정해도 됩니다.</p>
 <div className="nrRow"><label>목표 거리 (km)<input type="number" name="km" step=".001" min="0" max="500" defaultValue={(goal?.meters||0)/1000}/></label>
 <label>목표 횟수<input type="number" name="runs" min="0" max="50" defaultValue={goal?.runs||0}/></label></div>
 <textarea name="task" aria-label="과제 설명" maxLength="200" placeholder="예시 · 이지런 2회, 템포런 1회" defaultValue={goal?.task||''}/>
 <button className="nrPrimary">과제 저장</button></form>
 {visible&&consent?<form onSubmit={submit(f=>({action:'note',feedback:f.get('feedback')}))}><textarea aria-label="코치 피드백" name="feedback" maxLength="600" defaultValue={goal?.feedback||''} placeholder="이번 주 피드백을 작성하세요."/><button>피드백 저장</button></form>:<p>회원이 기록을 공유하면 담당 코치가 피드백을 작성할 수 있습니다.</p>}</details>}
{visible&&<><section><div className="nrRow">{['주','월','년'].map(t=><button key={t} aria-pressed={unit===t} onClick={()=>periodTab(t)}>{t==='년'?'연간':t+'간'}</button>)}</div>
 <div className="nrRow"><button aria-label="이전 기간" disabled={period(day,week,unit,-1).start<'2020-01-01'} onClick={()=>move(-1)}>‹</button>
 <strong>{start} ~ {short(end)}</strong><button aria-label="다음 기간" disabled={period(day,week,unit,1).start>maxDay} onClick={()=>move(1)}>›</button></div>
 <div className="nrRow nrStats"><div>누적 거리<b>{km(cur.meters)} km</b></div><div>평균 페이스<b>{pace(cur)} /km</b></div><div>러닝<b>{cur.runs}회</b></div></div>
 {cur.runs?<><div className="nrChart">{bars.map(b=><div key={b.label} title={b.label+' · '+km(b.meters)+' km'}><i style={{height:b.meters?Math.max(4,b.meters/peak*92):2,opacity:b.meters?1:.18}}/><span>{b.label}</span></div>)}</div>
 <details><summary>구간별 거리와 페이스 변화</summary>{bars.map(b=><div className="nrLine" key={b.label}><b>{b.label}</b><span>{km(b.meters)} km</span><span>{pace(b)} /km</span></div>)}</details>
 <p>총 {clock(cur.seconds)} (분:초) · 평균 페이스는 총 시간 ÷ 총 거리입니다.</p></>:<p>이 기간에는 러닝 기록이 없습니다.</p>}</section>
 {cur.runs>0&&<section><h3>활동 내역</h3>{cur.rows.map(e=><details key={e.id}><summary>{short(e.day)}　{km(e.meters)} km　{pace(e)} /km</summary>
 <p>{e.day} · {kinds[e.kind]} · {clock(e.seconds)} (분:초) {e.rpe?'· RPE '+e.rpe:''} {e.trainer?'· 트레이너':''}</p>
 {mine&&<div className="nrRow"><button onClick={()=>{open(e);window.scrollTo(0,0)}}>수정</button><button onClick={()=>{if(window.confirm('이 러닝 기록을 삭제할까요?'))request({action:'delete',id:e.id})}}>삭제</button></div>}</details>)}</section>}
 </>}
 </>}
 {tab==='리더보드'&&<section><h3>주간 리더보드</h3>
 {data.alias?<><div className="nrRow"><button aria-pressed={sort==='meters'} onClick={()=>order('meters')}>누적 거리</button><button aria-pressed={sort==='percent'} onClick={()=>order('percent')}>과제 달성률</button></div>
 {board.map(b=><div className={'nrLine '+(b.alias===data.alias?'nrMe':'')} key={b.alias}><span>{board.findIndex(x=>x[sort]===b[sort])+1}위　{b.alias}{b.alias===data.alias?' · 나':''}</span><b>{sort==='meters'?km(b.meters)+' km':b.percent+'%'}</b></div>)}
 {!board.length&&<p>목표를 배정받은 참여자가 없습니다.</p>}
 <p>월요일부터 일요일까지 한국 시간 기준입니다. 동점은 공동 순위이며 거리와 횟수 중 더 낮은 달성률을 적용합니다. 목표가 없으면 달성률 순위에서 제외합니다.</p></>:<><p>참여한 회원끼리 별명과 주간 누적 거리, 과제 달성률을 비교합니다.</p><button onClick={()=>go('설정')}>참여 설정</button></>}</section>}
 {tab==='설정'&&<section><h3>기록과 공개 범위</h3>
 <p>워치 자동 연동은 준비 중입니다. 현재는 직접 입력한 러닝만 집계합니다.</p>
 <form onSubmit={submit(f=>({action:'settings',consent:f.has('consent'),share:f.has('share'),alias:f.has('board')?f.get('alias').trim():''}))}>
 <p>개인 통계와 과제 달성률 계산을 위해 날짜, 장소 구분, 거리, 시간, 선택 입력한 운동 강도 및 연결한 트레이너 세션을 보관합니다. 거부해도 다른 NTAC 기능을 사용할 수 있습니다.</p>
 <label><input type="checkbox" name="consent" required defaultChecked={consent}/> [필수] 러닝 기록 및 관련 건강정보 처리에 동의합니다.</label>
 <label><input type="checkbox" name="share" defaultChecked={!!data.share}/> [선택] 담당 코치에게 기록과 달성률을 공유하고 피드백을 받습니다. 담당자 미배정 시 운영 관리자가 열람합니다.</label>
 <label><input type="checkbox" name="board" defaultChecked={!!data.alias} onChange={e=>{e.target.form.elements.alias.required=e.target.checked}}/> [선택] 리더보드 참여자에게 이전 주를 포함한 주간 거리, 달성률, 순위와 별명을 공개합니다.</label>
 <label>리더보드 별명<input name="alias" defaultValue={data.alias||''} pattern="[가-힣a-zA-Z0-9_]{2,12}" required={!!data.alias} placeholder="한글·영문·숫자·밑줄 2~12자"/></label>
 <p>공유는 체크 해제 후 저장하면 중단됩니다. 기록은 동의 철회 또는 탈퇴 시 삭제합니다. <a href={import.meta.env.BASE_URL+'privacy.html'} target="_blank" rel="noreferrer">개인정보처리방침</a></p>
 <button className="nrPrimary">설정 저장</button></form>
 {consent&&<button onClick={()=>{if(window.confirm('러닝 탭의 전체 기록·과제·피드백을 삭제하고 동의를 철회할까요? 기존 러닝 트레이너 원본은 유지됩니다.'))request({action:'withdraw'})}}>러닝 동의 철회 및 기록 삭제</button>}</section>}
 {busy&&<p role="status">처리 중…</p>}
 </fieldset></div>
}