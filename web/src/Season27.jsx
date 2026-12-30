import {useState,useEffect} from 'react'
import {supabase} from './lib/supabase.js'
import {shift} from './runMetrics.mjs'
import {tier,names,fmt,title27,index27,sessions27,start27,end27} from './season27.mjs'
import './Season27.css'

export function Join27({data,request}){
 const p=data.season27?.at(-1)
 const [rpe,setRpe]=useState(p?.rpe_only??false)
 const [err,fail]=useState('')
 if(!data.seasonEligible||data.today>end27)return null
 if(data.today<start27)return <p>인천 HYROX · 19주 시즌 신청 및 훈련은 2027년 1월 4일에 시작됩니다.</p>
 const logs=(data.entries||[]).filter(x=>x.day>=shift(data.today,-28)&&x.day<data.today)
 const days=new Set(logs.map(x=>x.day)).size
 const known=days>=4
 const prev=p&&tier(p)
 const tt=p?.tt??(data.tt27?Math.round(1800000/data.tt27):'')
 return <details className="season27" open={!p}>
 <summary>{p?'인천 시즌 · 주 '+p.freq+'회 · '+(prev.l<0?'적응':names[prev.l])+(p.rpe_only?' · RPE':'')+'　변경':'인천 HYROX · 19주 참여 신청'}</summary>
 {prev?.rank===4&&!p.c_ok&&<p>C 확장은 코치 승인 전까지 B로 진행합니다. 승인 요청 시 러닝 설정에서 코치 공유를 켜 주세요.</p>}
 <form onSubmit={e=>{
   e.preventDefault()
   const f=new FormData(e.currentTarget),mins=+f.get('mins'),longest=+f.get('longest'),count=+f.get('days')
   if(count?(!mins||!longest||longest>4*mins+2||4*mins>longest*count+2):mins||longest){
     fail('최근 4주 평균 시간과 최장 시간, 러닝 일수를 확인해 주세요. 이력이 없으면 모두 0으로 입력하세요.');return
   }
   fail('')
   request({action:'season27',day:data.today,consent:data.consent||f.has('accept'),freq:+f.get('freq'),mins,longest,days:count,
    experienced:f.has('experienced'),rpe_only:rpe,tt:rpe?null:+f.get('tt')})
 }}>
 <p>1월 4일 – 5월 16일 · 선택한 횟수에 맞춰 이번 주부터 배정합니다.</p>
 <label>주간 러닝 횟수<select name="freq" defaultValue={p?.freq||''} required><option value="">횟수 선택</option>{[2,3,4].map(n=><option key={n} value={n}>주 {n}회</option>)}</select></label>
 <label><input type="checkbox" checked={rpe} onChange={e=>setRpe(e.target.checked)}/> 아직 30분 연속으로 달리기 어려워요</label>
 {rpe?<p>TT 없이 체감 강도(RPE)와 걷기·조깅으로 시작합니다. 이후 이곳에서 TT를 등록하세요.</p>:
 <label>30분 TT 거리 (m) · 필수<input required name="tt" type="number" inputMode="numeric" min="1000" max="13000" defaultValue={tt} placeholder="예시 6000"/></label>}
 {!rpe&&tt&&<small>기존 기록을 불러왔습니다. 실제 거리를 확인하세요.</small>}
 <p>최근 4주 러닝 · {known&&!p?'앱 기록 기준입니다. 외부 러닝을 포함해 수정하세요.':'러닝 이력이 없으면 0을 입력하세요.'}</p>
 <div className="nrRow">{[['mins','주 평균(분)',Math.round(logs.reduce((a,b)=>a+b.seconds,0)/240),2000],['longest','최장 1회(분)',Math.round(Math.max(0,...logs.map(x=>x.seconds))/60),1000],['days','총 일수',days,28]].map(([k,t,v,max])=><label key={k}>{t}<input name={k} required type="number" min="0" max={max} inputMode="numeric" defaultValue={p?.[k]??(known?v:'')}/></label>)}</div>
 {!rpe&&<label><input type="checkbox" name="experienced" defaultChecked={!!p?.experienced}/> 최근 역치주나 변속주를 꾸준히 했어요</label>}
 <p>개인 배정에 사용하는 TT·러닝 이력은 러닝 동의를 철회하면 삭제됩니다. 코치 공유는 기존 설정을 따릅니다.</p>
 {!data.consent&&<label><input name="accept" type="checkbox" required/> 개인 훈련 배정과 활동 통계를 위한 러닝 기록 및 관련 건강정보 처리에 동의합니다. <a href={import.meta.env.BASE_URL+'privacy.html'}>개인정보처리방침</a></label>}
 {err&&<p role="alert">{err}</p>}
 {p?.c_ok&&<p>변경 후 C 확장은 다시 승인이 필요합니다.</p>}
 <button className="nrPrimary">{p?'이번 주부터 다시 배정':'신청하고 내 훈련 보기'}</button>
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
