import {useState,useEffect,useRef} from 'react'
import {supabase} from './lib/supabase.js'
import {shift} from './runMetrics.mjs'
import {ttMeters,withProfileTT,tier,names,fmt,title27,index27,sessions27,start27,end27} from './season27.mjs'
import './Season27.css'

const savedLabel=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
const questions={
 pace:['30분 TT 평균 페이스를 입력해 주세요.'],
 freq:['일주일에 몇 번 달리고 싶으세요?',[[2,'주 2회'],[3,'주 3회'],[4,'주 4회']]],
 days:['최근 한 달 동안 얼마나 자주 달렸나요?',[[0,'거의 달리지 않았어요'],[4,'주 1회'],[8,'주 2회'],[12,'주 3회'],[16,'주 4회 이상']]],
 continuous:['편한 속도로 쉬지 않고 얼마나 달릴 수 있나요?',[[5,'10분 미만'],[20,'10분 이상 30분 미만'],[35,'30분 이상 45분 미만'],[50,'45분 이상 60분 미만'],[60,'60분 이상']]],
 time:['평소 한 번에 얼마나 오래 달리세요?',[[5,'10분 미만'],[20,'10분 이상 30분 미만'],[35,'30분 이상 45분 미만'],[50,'45분 이상 60분 미만'],[65,'60분 이상']]],
 review:['내 추천 훈련']
}
function surveyHistory(data){
 const from=shift(data.today,-28)
 const logs=(data.entries||[]).filter(e=>e.day>=from&&e.day<data.today&&e.seconds>0)
 const days=new Set(logs.map(e=>e.day)).size
 const blocks=new Set(logs.map(e=>Math.floor((Date.parse(e.day)-Date.parse(from))/604800000)))
 const mins=Math.round(logs.reduce((s,e)=>s+e.seconds,0)/240)
 const longest=Math.round(Math.max(0,...logs.map(e=>e.seconds))/60)
 if(days<8||blocks.size<3||mins<1||mins>2000||longest>1000||longest*days+2<4*mins)return null
 return {days,mins,longest}
}
export function Join27({data,request,compact=false}){
 const p=withProfileTT(data.season27?.at(-1),data.tt27)
 const recheck=!!p?.setup_review_required
 const history=surveyHistory(data)
 const [auto,setAuto]=useState(!!history&&!data.manualSurvey&&!recheck&&!data.applying)
 const [step,go]=useState('freq')
 const saved=p?.tt?Math.round(1800000/p.tt):data.tt27
 const [pace,setPace]=useState(()=>saved?savedLabel(saved):'')
 const [fast,shortcut]=useState(false)
 const [level,setLevel]=useState(p?.selected_level??'')
 const [a,answer]=useState({freq:p?.freq})
 const [experienced,setExp]=useState(!!p?.experienced)
 const [consent,accept]=useState(false)
 const head=useRef(null)
 const focus=useRef(false)
 useEffect(()=>{
  if(focus.current){
   head.current?.focus({preventScroll:true})
   head.current?.closest('.survey27')?.scrollIntoView({block:'nearest'})
  }
 },[step])
 if(!data.seasonEligible||data.today>end27)return null
 if(data.today<start27&&!data.setup27&&!data.applying&&!recheck)return <p>1월 4일 인천 시즌 시작</p>
 const useLogs=!fast&&auto&&!!history&&!recheck&&!data.applying
 const rpe=!fast&&a.continuous<30
 const route=fast?['freq','pace','review']:['freq',...(useLogs?[]:['days']),'continuous',...(useLogs||a.days===0?[]:['time']),'review']
 const pos=route.indexOf(step)
 const move=k=>{focus.current=true;go(k)}
 const choose=v=>{
  answer({...a,[step]:v})
  if(step==='continuous')move(!useLogs&&a.days!==0?'time':'review')
  else move(route[pos+1])
 }
 const days=a.days||0
 const time=days?a.time||0:0
 const longest=days?Math.max(time,a.continuous||0):0
 const manual={days,mins:Math.round((time*(days-1)+longest)/4),longest}
 const input={freq:a.freq,...(useLogs?history:fast?{days:0,mins:0,longest:0}:manual),experienced:!rpe&&experienced,rpe_only:rpe,tt:fast?ttMeters(pace):!rpe&&saved?ttMeters(savedLabel(saved)):null}
 const valid=(key,value)=>questions[key][1]?.some(([v])=>v===value)
 const complete=valid('freq',a.freq)&&(fast?!!input.tt:valid('continuous',a.continuous)&&(useLogs||valid('days',a.days)&&(a.days===0||valid('time',a.time))))
 const evidence=fast?{setup_method:'tt'}:{setup_method:'survey',survey_source:useLogs?'history':'manual',survey_answers:{continuous:a.continuous,...(!useLogs?{days:a.days,time:a.days===0?null:a.time}:{})}}

 const recommendation=tier(input)
 const suggested=recommendation.l
 if(level!==''&&!rpe&&suggested>=0)input.selected_level=Number(level)
 const prev=p&&tier(p)
 const {rank,l}=tier(input)
 const i=Math.max(0,index27(data.today))
 const list=step==='review'&&!data.applying?sessions27(i,input,{...data.weeks27?.[i],results:data.results27},data.race27,data.entries):[]
 const send=e=>{
  e.preventDefault()
  if(step==='pace'&&complete){move('review');return}
  if(step==='review'&&complete&&(data.consent||consent)){
    request({...input,...evidence,action:'season27',day:data.today<start27?start27:data.today,consent:true})
  }
 }
 return <details name={compact?"run-options":undefined} className="season27 survey27" open={recheck||(!compact&&!p&&(!data.applying||data.firstVisit))}>
 <summary>{compact?<><span>{recheck?'초기 러닝 설정 다시 확인':'러닝 레벨 · 주간 횟수'}</span><small>{p?(prev.l<0?'적응':names[prev.l])+' · 주 '+p.freq+'회':'설정하기'}</small></>:p?'인천 시즌 · 주 '+p.freq+'회 · '+(prev.l<0?'적응':names[prev.l])+(p.rpe_only?' · RPE':p.tt?' · TT '+savedLabel(saved)+'/km':'')+'　변경':data.applying?'인천 HYROX · 러닝 설정 및 신청':'나의 러닝 설정'}</summary>
 {recheck&&<p role="status">초기 설정을 다시 확인해 주세요. 기존 참여 승인과 운동 기록은 유지됩니다.</p>}
 {prev?.rank===4&&!p.c_ok&&<p>C 확장은 코치 승인 전까지 B로 진행합니다. 승인 요청 시 러닝 설정에서 코치 공유를 켜 주세요.</p>}
 <form onSubmit={send}>
 <div className="surveyTop"><small>{step==='review'?'추천 결과':step==='freq'?'주간 목표':fast?'30분 TT':'러닝 경험'}</small>
 {pos>0&&<button type="button" onClick={()=>{if(step==='pace'){shortcut(false);setLevel('');answer({freq:a.freq})}move(route[pos-1])}}>이전</button>}</div>
 <progress aria-label="설문 진행률" max={route.length-1} value={Math.min(pos+1,route.length-1)}/>
 <h3 ref={head} tabIndex={-1} aria-live="polite">{data.applying&&step==='review'?'신청 내용 확인':questions[step][0]}</h3>
 {step==='freq'&&<>
 <button type="button" className="nrPrimary" onClick={()=>{shortcut(true);setLevel('');answer({freq:a.freq||2});move('pace')}}>30분 TT 평균 페이스로 레벨 확인</button>
 <p>TT를 모르면 아래에서 주간 횟수를 선택하고 러닝 경험 설문을 완료해 주세요.</p>
 </>}
 {step==='pace'&&<>
 <label>주간 횟수<select value={a.freq} onChange={e=>answer({freq:+e.target.value})}>{[2,3,4].map(n=><option key={n} value={n}>주 {n}회</option>)}</select></label>
 <label>평균 페이스 (분:초/km)<input value={pace} onChange={e=>{setPace(e.target.value.trim());setLevel('')}} placeholder="5:30" required/></label>
 <p>예시 5:30은 1km당 5분 30초예요. 2:19~15:00 사이로 입력해 주세요.</p>
 <button key="paceNext" disabled={!complete} className="nrPrimary">추천 레벨 확인</button></>}
 {step==='freq'&&useLogs&&<p>최근 4주에 {history.days}일 달렸어요. 기록이 있는 질문은 건너뜁니다.</p>}
 {step==='continuous'&&<p>30분 미만이면 걷기와 조깅부터 시작해요.</p>}
 {step==='time'&&<p>최근 한 달을 떠올려 주세요. 걷거나 쉬는 시간은 빼고 골라 주세요.</p>}
 {questions[step][1]&&<div key={step} className={'surveyChoices '+(step==='freq'?'surveyFreq':'')}>
 {questions[step][1].map(([value,label])=><button key={value} type="button" aria-pressed={a[step]===value} onClick={()=>choose(value)}>{label}<span aria-hidden="true">›</span></button>)}</div>}

 {step==='review'&&<>
 {input.tt?<p>30분 TT {fast?pace:savedLabel(saved)}/km 기준 · {recommendation.rank===4?'Lv.4 C 확장 후보 · 승인 전 B':names[suggested]+' 추천'}</p>:<p>{useLogs?'최근 4주 기록 기준':'선택한 답변으로 추정'} · {input.mins}분/주 · 체감 강도(RPE) 기준</p>}
 {rpe||suggested<0?<p>현재 수준에 맞춰 걷기와 조깅부터 시작합니다.</p>:<label>내 러닝 레벨
 <select value={level} onChange={e=>setLevel(e.target.value)}>
 <option value="">추천 · {names[suggested]}</option>
 {names.slice(0,4).map((name,j)=><option key={j} value={j}>{name}</option>)}
 </select></label>}
 {!rpe&&<label><input type="checkbox" checked={experienced} onChange={e=>setExp(e.target.checked)}/> 최근 역치주나 변속주를 꾸준히 했어요</label>}
 {data.applying?<p>주 {a.freq}회 · {l<0?'걷기·조깅 적응':names[l]}<br/>승인되면 개인 훈련 일정과 목표 페이스가 열립니다.</p>:<><div className="surveyPlan"><small>{l<0?'걷기·조깅 적응':names[l]} · 주 {a.freq}회 · {title27(i)}</small>
 {list.length?list.map(x=><div key={x.date}><b>{x.date.slice(5).replace('-','.')} · {x.title}</b><span>{x.target}</span></div>):<p>이번 주 훈련은 승인 후 공개됩니다.</p>}</div>
 {list[0]?.assignmentReason&&<p>{list[0].assignmentReason}</p>}
 </>}
 {rank===4&&<p>C 확장은 코치 승인 후 적용됩니다.</p>}
 {!data.applying&&<p>역치주·Fartlek 완료 후 체감 강도(RPE)를 남기면 다음 훈련에 반영해요. Zone 2는 통계용 기록으로 유지됩니다.</p>}
 {p?.c_ok&&<p>변경 후 C 확장은 다시 승인이 필요합니다.</p>}
 <p>러닝 동의 철회 시 개인 배정에 사용하는 러닝 이력은 삭제됩니다. 코치 공유는 기존 설정을 따릅니다.</p>
 {!data.consent&&<label><input name="accept" type="checkbox" required checked={consent} onChange={e=>accept(e.target.checked)}/> 개인 훈련 배정과 활동 통계를 위한 러닝 기록 및 관련 건강정보 처리에 동의합니다. <a href={import.meta.env.BASE_URL+'privacy.html'}>개인정보처리방침</a></label>}
 <button key="submit27" disabled={!complete||(!data.consent&&!consent)} className="nrPrimary">{recheck?'초기 설정 다시 저장':p?'이번 주부터 다시 배정':data.applying?'무료 참여 신청':'신청하고 내 훈련 보기'}</button>
 </>}
 {!fast&&history&&!recheck&&!data.applying&&(step==='freq'||step==='review')&&<button type="button" className="surveySwitch" onClick={()=>{setAuto(!auto);answer({freq:a.freq});setLevel('');move('freq')}}>{useLogs?'기록 대신 직접 답하기':'최근 4주 기록 사용하기'}</button>}
 </form></details>
}

export function SeasonApply({firstVisit=false}){
 const [data,set]=useState(null),[busy,wait]=useState(false),[msg,say]=useState('')
 async function run(payload={}){
   wait(true);say('')
   try{
    const r=await supabase.rpc('season27_gate',{payload})
    if(r.error)throw r.error
    set(r.data)
   }catch{say('시즌 신청 상태를 확인하지 못했습니다. 새로고침해 주세요.')}
   finally{wait(false)}
 }
 useEffect(()=>{run()},[])
 if(!data)return msg?<p>{msg}</p>:null
 if(!data.pending&&(!data.seasonEligible||data.today<'2027-01-02'||data.today>end27))return null
 return <div className="nr"><fieldset disabled={busy}>
 {msg&&<p role="alert">{msg}</p>}
 {data.pending?<section>인천 HYROX · 참여 승인 대기 중
 <button onClick={()=>location.reload()}>승인 확인</button>
 <button onClick={()=>run({action:'cancel'})}>신청 취소</button></section>:
 <Join27 data={{...data,applying:true,firstVisit}} request={p=>run({...p,action:'apply'})}/>}
 </fieldset></div>
}
export function SeasonDesk({onWeeks}){
 const [tab,selectTab]=useState('people')
 const [queue,requests]=useState([])
 const [all,set]=useState([]),[i,week]=useState(0),[l,level]=useState(3),[n,freq]=useState(4)
 const [msg,say]=useState(''),[busy,wait]=useState(true),[draft,edit]=useState(null)
 const tabs=useRef(null)
 const serial=useRef(0)
 async function load(payload={action:'desk'}){
   const id=++serial.current
   wait(true);say('')
   try{
     const {data,error}=await supabase.rpc('season27_gate',{payload})
     if(id!==serial.current)return
     if(error||!data.weeks27?.length)throw error
     const released=data.weeks27.filter(w=>w.active)
     const initial=payload.action==='desk'&&!all.length
     const focus=payload.action==='publish'?payload.monday:initial&&data.today<start27?released[0]?.monday:null
     if(initial||payload.action==='publish'||payload.action==='draft')onWeeks?.(data.weeks27,focus)
     set(data.weeks27);requests(data.queue||[])
     if(payload.action==='publish'||payload.action==='draft')edit(null)
     if(initial){
       const pending=data.weeks27.findIndex(r=>r.prepared&&!r.active)
       week(pending>=0?pending:Math.min(18,Math.max(0,index27(data.today))))
     }
     const messages={approve:payload.name+' 님의 참여를 승인했습니다.',reject:payload.name+' 님의 신청을 반려했습니다.',draft:'프로그램 초안을 저장했습니다.',publish:payload.monday+' 주차를 회원 캘린더에 공개했습니다.'}
     say(messages[payload.action]||'')
   }catch(e){if(id===serial.current)say(e?.code==='P0001'?e.message:'처리하지 못했습니다. 다시 시도해 주세요.')}
   finally{if(id===serial.current)wait(false)}
 }
 useEffect(()=>{load();return ()=>{serial.current++}},[])
 const rule=draft||all[i]
 const items=tab==='weeks'&&rule?.prepared?sessions27(i,{freq:n,preview:l,mins:300,longest:105,days:16,c_ok:true,experienced:true}, {...rule,active:true},null):[]
 const pendingWeeks=all.filter(r=>r.prepared&&!r.active).length
 function choose(next){
   if(tab===next||busy)return
   selectTab(next);say('')
 }
 return <section className="season27 desk27" aria-label="인천 HYROX 승인 관리" aria-busy={busy}>
 <div className="deskHead27"><strong>인천 HYROX</strong>
 <button type="button" disabled={busy} onClick={()=>load()}>{busy?'처리 중…':'새로고침'}</button></div>
 {all.length>0&&<div ref={tabs} className="deskTabs27" role="tablist" aria-label="승인 구분" onKeyDown={e=>{
   if(busy||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return
   e.preventDefault()
   const keys=['people','weeks']
   const next=e.key==='Home'?keys[0]:e.key==='End'?keys.at(-1):keys[(keys.indexOf(tab)+(e.key==='ArrowLeft'?keys.length-1:1))%keys.length]
   choose(next);tabs.current.querySelector('#desk-tab-'+next)?.focus()
 }}>
 {['people','weeks'].map(key=><button key={key} type="button" role="tab" id={'desk-tab-'+key} aria-controls={'desk-panel-'+key} aria-selected={tab===key} tabIndex={tab===key?0:-1} aria-disabled={busy} onClick={()=>choose(key)}>
 {key==='people'?'참여 승인':'프로그램 승인'}
 <small>{key==='people'?'대기 '+queue.length+'명':'대기 '+pendingWeeks+'주'}</small>
 </button>)}
 </div>}
 {msg&&<p role="status">{msg}</p>}
 {all.length>0&&<>
 <div role="tabpanel" id="desk-panel-people" aria-labelledby="desk-tab-people" hidden={tab!=='people'}>
 {tab==='people'&&<fieldset disabled={busy}>
 {queue.length?<p>승인하면 해당 회원의 개인 훈련이 열립니다.</p>:<p>승인을 기다리는 회원이 없습니다.</p>}
 {queue.map(x=><div key={x.uid} className="applicant27">
 <b>{x.name} · 주 {x.freq}회</b>
 <button type="button" className="pt-primary" onClick={()=>load({...x,action:'approve'})}>참여 승인</button>
 <button type="button" onClick={()=>window.confirm(x.name+' 님의 신청을 반려할까요?')&&load({...x,action:'reject'})}>반려</button>
 </div>)}
 </fieldset>}
 </div>
 <div role="tabpanel" id="desk-panel-weeks" aria-labelledby="desk-tab-weeks" hidden={tab!=='weeks'}>
 {tab==='weeks'&&rule&&<fieldset disabled={busy}>
 <p>공개 {all.filter(w=>w.active).length}주 / 전체 {all.length}주 · 승인하면 참여 회원 모두에게 해당 주차가 공개됩니다.</p>
 <div className="deskLine">
 <label>시즌 주차<select value={i} onChange={e=>{if(!draft||window.confirm('저장하지 않은 변경을 닫을까요?')){week(+e.target.value);edit(null);say('')}}}>{all.map((r,j)=><option value={j} key={j}>{r.monday.slice(5)} · {title27(j)}{r.active?' · 공개':r.prepared?' · 승인 대기':' · 편성 예정'}</option>)}</select></label>
 <label>미리보기 레벨<select value={l} onChange={e=>level(+e.target.value)}>{names.map((s,j)=><option key={j} value={j}>{s}</option>)}</select></label>
 <label>횟수<select value={n} onChange={e=>freq(+e.target.value)}>{[2,3,4].map(z=><option key={z} value={z}>주 {z}회</option>)}</select></label>
 </div>
 {!rule.prepared?<p>아직 초안이 없습니다.</p>:<>
 <p>{rule.active?"공개 완료":"승인 대기"} · 체감 강도 기준 · {fmt(items.reduce((s,x)=>s+x.duration,0))} {i===18?'(선택 조깅 포함)':''}</p>
 {items.map(x=><details key={x.date}><summary>{x.date.slice(5)}　{x.title} · {x.target}</summary>{x.sections.map(s=><div key={s.title}><b>{s.title}</b>{s.items.map((line,j)=><p key={j}>{line}</p>)}</div>)}</details>)}
 <div className="deskLine">
 <label>전 레벨 메인 시간<select disabled={rule.active} value={rule.volume} onChange={e=>edit({...rule,volume:+e.target.value})}>{[50,60,70,80,90,100,105,110].map(v=><option key={v} value={v}>{v}%</option>)}</select></label>
 <label>목표 강도<select disabled={rule.active} value={rule.effort} onChange={e=>edit({...rule,effort:+e.target.value})}>{[0,-1,-2].map(v=><option key={v} value={v}>{v?'RPE '+v:'기본'}</option>)}</select></label>
 </div>
 <label>공통 안내<input disabled={rule.active} value={rule.cue} maxLength={180} onChange={e=>edit({...rule,cue:e.target.value})}/></label>
 {!rule.active&&<div className="deskLine"><button type="button" disabled={!draft} onClick={()=>load({...rule,action:'draft'})}>초안 저장</button>
 <button type="button" className="pt-primary" onClick={()=>window.confirm(rule.monday+' 주차를 모든 레벨에 일괄 공개할까요?')&&load({...rule,action:'publish'})}>프로그램 승인 및 공개</button></div>}
 </>}
 </fieldset>}
 </div>
 </>}
 </section>
}
