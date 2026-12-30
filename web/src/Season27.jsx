import {useState,useEffect,useRef} from 'react'
import {supabase} from './lib/supabase.js'
import {shift} from './runMetrics.mjs'
import {tier,names,fmt,title27,index27,sessions27,start27,end27} from './season27.mjs'
import './Season27.css'

const questions={
 freq:['일주일에 몇 번 달리고 싶으세요?',[[2,'주 2회'],[3,'주 3회'],[4,'주 4회']]],
 days:['최근 한 달 동안 얼마나 자주 달렸나요?',[[0,'거의 달리지 않았어요'],[4,'주 1회'],[8,'주 2회'],[12,'주 3회'],[16,'주 4회 이상']]],
 continuous:['편한 속도로 쉬지 않고 얼마나 달릴 수 있나요?',[[5,'10분 미만'],[20,'10분 이상 30분 미만'],[35,'30분 이상 45분 미만'],[50,'45분 이상 60분 미만'],[60,'60분 이상']]],
 time:['평소 한 번에 얼마나 오래 달리세요?',[[5,'10분 미만'],[20,'10분 이상 30분 미만'],[35,'30분 이상 45분 미만'],[50,'45분 이상 60분 미만'],[65,'60분 이상']]],
 tt:['30분 동안 최대한 멀리 달린 거리는요?'],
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
export function Join27({data,request}){
 const p=data.season27?.at(-1)
 const history=surveyHistory(data)
 const [auto,setAuto]=useState(!!history&&!data.manualSurvey)
 const [step,go]=useState('freq')
 const [a,answer]=useState({freq:p?.freq})
 const existing=p?.tt??(data.tt27?Math.round(1800000/data.tt27):null)
 const [km,setKm]=useState(existing?String(existing/1000):'')
 const [experienced,setExp]=useState(!!p?.experienced)
 const [consent,accept]=useState(false)
 const [error,warn]=useState('')
 const head=useRef(null)
 const focus=useRef(false)
 useEffect(()=>{
  if(focus.current){
   head.current?.focus({preventScroll:true})
   head.current?.closest('.survey27')?.scrollIntoView({block:'nearest'})
  }
 },[step])
 if(!data.seasonEligible||data.today>end27)return null
 if(data.today<start27)return <p>인천 HYROX · 19주 시즌 신청 및 훈련은 2027년 1월 4일에 시작됩니다.</p>
 const useLogs=auto&&!!history
 const rpe=a.continuous<30
 const route=['freq',...(useLogs?[]:['days']),'continuous',...(useLogs||a.days===0?[]:['time']),...(rpe?[]:['tt']),'review']
 const pos=route.indexOf(step)
 const move=k=>{warn('');focus.current=true;go(k)}
 const choose=v=>{
  answer({...a,[step]:v})
  if(step==='continuous')move(!useLogs&&a.days!==0?'time':v<30?'review':'tt')
  else move(route[pos+1])
 }
 const days=a.days||0
 const time=days?a.time||0:0
 const longest=days?Math.max(time,a.continuous||0):0
 const manual={days,mins:Math.round((time*(days-1)+longest)/4),longest}
 const meters=Math.round(Number(km.trim().replace(',','.'))*1000)
 const input={freq:a.freq,...(useLogs?history:manual),experienced:!rpe&&experienced,rpe_only:rpe,tt:rpe?null:meters}
 const prev=p&&tier(p)
 const {rank,l}=tier(input)
 const i=index27(data.today)
 const list=step==='review'?sessions27(i,input,data.weeks27?.[i],data.race27):[]
 const send=e=>{
  e.preventDefault()
  if(step==='tt'){
    if(!/^\d{1,2}([.,]\d{1,3})?$/.test(km.trim())||meters<1000||meters>13000){warn('1~13km 사이의 거리를 km 단위로 입력해 주세요. 예시 5.25');return}
    move('review')
  }else if(step==='review'&&(data.consent||consent)){
    request({...input,action:'season27',day:data.today,consent:true})
  }
 }
 return <details className="season27 survey27" open={!p}>
 <summary>{p?'인천 시즌 · 주 '+p.freq+'회 · '+(prev.l<0?'적응':names[prev.l])+(p.rpe_only?' · RPE':'')+'　변경':'인천 HYROX · 19주 참여 신청'}</summary>
 {prev?.rank===4&&!p.c_ok&&<p>C 확장은 코치 승인 전까지 B로 진행합니다. 승인 요청 시 러닝 설정에서 코치 공유를 켜 주세요.</p>}
 <form onSubmit={send}>
 <div className="surveyTop"><small>{step==='review'?'추천 결과':(pos+1)+' / '+(route.length-1)}</small>
 {pos>0&&<button type="button" onClick={()=>move(route[pos-1])}>이전</button>}</div>
 <progress aria-label="설문 진행률" max={route.length-1} value={Math.min(pos+1,route.length-1)}/>
 <h3 ref={head} tabIndex={-1} aria-live="polite">{questions[step][0]}</h3>
 {step==='freq'&&useLogs&&<p>최근 4주에 {history.days}일 달렸어요. 기록이 있는 질문은 건너뜁니다.</p>}
 {step==='continuous'&&<p>30분 미만이면 TT 없이 체감 강도(RPE)로 시작합니다.</p>}
 {step==='time'&&<p>최근 한 달을 떠올려 주세요. 걷거나 쉬는 시간은 빼고 골라 주세요.</p>}
 {questions[step][1]&&<div key={step} className={'surveyChoices '+(step==='freq'?'surveyFreq':'')}>
 {questions[step][1].map(([value,label])=><button key={value} type="button" aria-pressed={a[step]===value} onClick={()=>choose(value)}>{label}<span aria-hidden="true">›</span></button>)}</div>}
 {step==='tt'&&<>
 <p>30분 타임 트라이얼(TT)에서 달린 총거리를 입력해 주세요.{existing?' 저장된 기록을 불러왔어요.':''}</p>
 <label className="km27"><input aria-label="30분 TT 거리 (km)" name="tt" required inputMode="decimal" value={km} placeholder="예시 5.25" onChange={e=>{setKm(e.target.value);warn('')}}/>km</label>
 {error&&<p role="alert">{error}</p>}
 <button key="confirmTT" className="nrPrimary">추천 훈련 보기</button></>}
 {step==='review'&&<>
 <p>{useLogs?'최근 4주 기록 기준':'선택한 답변으로 추정'} · {input.mins}분/주 · {rpe?'RPE 기반':'TT '+meters/1000+'km'}</p>
 {!rpe&&<label><input type="checkbox" checked={experienced} onChange={e=>setExp(e.target.checked)}/> 최근 역치주나 변속주를 꾸준히 했어요</label>}
 <div className="surveyPlan"><small>{l<0?'걷기·조깅 적응':names[l]} · 주 {a.freq}회 · {title27(i)}</small>
 {list.length?list.map(x=><div key={x.date}><b>{x.date.slice(5).replace('-','.')} · {x.title}</b><span>{x.target}</span></div>):<p>이번 주 훈련 공개가 중지되었습니다.</p>}</div>
 {rank===4&&<p>C 확장은 코치 승인 후 적용됩니다.</p>}
 {rpe&&<p>나중에 30분 연속 러닝이 가능해지면 설문을 다시 열어 TT를 등록하세요.</p>}
 {p?.c_ok&&<p>변경 후 C 확장은 다시 승인이 필요합니다.</p>}
 <p>러닝 동의 철회 시 개인 배정에 사용하는 TT와 러닝 이력은 삭제됩니다. 코치 공유는 기존 설정을 따릅니다.</p>
 {!data.consent&&<label><input name="accept" type="checkbox" required checked={consent} onChange={e=>accept(e.target.checked)}/> 개인 훈련 배정과 활동 통계를 위한 러닝 기록 및 관련 건강정보 처리에 동의합니다. <a href={import.meta.env.BASE_URL+'privacy.html'}>개인정보처리방침</a></label>}
 <button key="submit27" disabled={!data.consent&&!consent} className="nrPrimary">{p?'이번 주부터 다시 배정':'신청하고 내 훈련 보기'}</button>
 </>}
 {history&&(step==='freq'||step==='review')&&<button type="button" className="surveySwitch" onClick={()=>{setAuto(!auto);move('freq')}}>{useLogs?'기록 대신 직접 답하기':'최근 4주 기록 사용하기'}</button>}
 </form></details>
}

export function SeasonDesk(){
 const [all,set]=useState([]),[i,week]=useState(0),[l,level]=useState(3),[n,freq]=useState(4)
 const [msg,say]=useState(''),[busy,wait]=useState(false),[draft,edit]=useState(null)
 async function load(payload={}){
   wait(true);say('')
   try{
     const {data,error}=await supabase.rpc('ntac_runs',{payload})
     if(error||!data.weeks27?.length)throw error
     set(data.weeks27);edit(null)
     if(payload.action)say('변경 내용을 저장했습니다.')
     else week(Math.min(18,Math.max(0,index27(data.today))))
   }catch{say('시즌을 불러오거나 저장하지 못했습니다. 다시 시도해 주세요.')}
   finally{wait(false)}
 }
 useEffect(()=>{load()},[])
 const rule=draft||all[i]
 const items=rule?sessions27(i,{freq:n,preview:l,mins:300,longest:105,days:16,c_ok:true,experienced:true,tt:6000}, {...rule,active:true},null):[]
 return <details className="season27 desk27">
 <summary>인천 HYROX · 19주 자동 편성</summary>
 <p>2027.01.04 – 05.16 · 참여 회원에게는 아래 수동 편성보다 이 시즌 일정이 우선합니다. 1월 4일부터 신청 가능합니다.</p>
 {msg&&<p role="status">{msg}</p>}
 {!rule?<button disabled={busy} onClick={()=>load()}>다시 불러오기</button>:
 <fieldset disabled={busy}>
 <div className="deskLine">
 <label>시즌 주차<select value={i} onChange={e=>{if(!draft||window.confirm('저장하지 않은 변경을 닫을까요?')){week(+e.target.value);edit(null);say('')}}}>{all.map((r,j)=><option value={j} key={j}>{r.monday.slice(5)} · {title27(j)}{!r.active?' (중지)':''}</option>)}</select></label>
 <label>미리보기 레벨<select value={l} onChange={e=>level(+e.target.value)}>{names.map((s,j)=><option key={j} value={j}>{s}</option>)}</select></label>
 <label>횟수<select value={n} onChange={e=>freq(+e.target.value)}>{[2,3,4].map(z=><option key={z} value={z}>주 {z}회</option>)}</select></label>
 </div>
 <p>30분 TT 6km 예시 · {fmt(items.reduce((s,x)=>s+x.duration,0))} {i===18?'(선택 조깅 포함)':''}</p>
 {items.map(x=><details key={x.date}><summary>{x.date.slice(5)}　{x.title} · {x.target}</summary>{x.sections[0].items.map((line,j)=><p key={j}>{line}</p>)}</details>)}
 <div className="deskLine">
 <label>전 레벨 메인 시간<select value={rule.volume} onChange={e=>edit({...rule,volume:+e.target.value})}>{[50,60,70,80,90,100,105,110].map(v=><option key={v} value={v}>{v}%</option>)}</select></label>
 <label>목표 강도<select value={rule.effort} onChange={e=>edit({...rule,effort:+e.target.value})}>{[0,-1,-2].map(v=><option key={v} value={v}>{v?'RPE '+v:'기본'}</option>)}</select></label>
 <label>회원 공개<select value={String(rule.active)} onChange={e=>edit({...rule,active:e.target.value==='true'})}><option value="true">공개</option><option value="false">공개 중지</option></select></label>
 </div>
 <label>공통 안내<input value={rule.cue} maxLength={180} onChange={e=>edit({...rule,cue:e.target.value})}/></label>
 <button disabled={!draft} className="pt-primary" onClick={()=>load({...rule,action:'season27_week',day:rule.monday})}>주차 변경 저장</button>
 </fieldset>}
 </details>
}
