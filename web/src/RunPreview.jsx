import RunTrainerPage from './runTrainer/RunTrainerPage.jsx'
import {useState} from 'react'
import RunningHub from './RunningHub.jsx'
import './App.css'
import {shift} from './runMetrics.mjs'

// Isolated demo identities. Never use an authenticated member, local program cache or server RPC.
const member={id:'demo-runner',full_name:'테스트 러너'}
const coach={id:'demo-coach',full_name:'테스트 코치'}
const baseDay='2026-12-30'
const monday=day=>shift(day,-((new Date(day).getUTCDay()+6)%7))
const learned=new URLSearchParams(location.search).get('adaptive')==='1'
function createDemo(season){
 const today=season?(learned?'2027-02-01':'2027-01-04'):baseDay
 let season27=null
 const weeks27=Array.from({length:19},(_,i)=>({monday:shift('2027-01-04',i*7),active:true,volume:100,effort:0,cue:''}))
 const entries=[],plans=[],goals={}
 const add=(day,km,pace,rpe,kind='out')=>entries.push({id:'sample-'+day,day,meters:km*1000,seconds:Math.round(km*pace),rpe,kind})
 for(let i=0;i<47;i++){
   const wk=shift('2026-01-05',7*i)
   add(wk,4+i%4,367-i,4)
   add(shift(wk,3),5+i%5,348-i,6,'in')
   if(i%4!==0)add(shift(wk,5),8+i%6,374-i,5)
 }
 const runs=[[1,5,337,4],[3,6,312,7],[6,9,341,5],[8,5,330,4],[10,7,301,7],[12,10,335,5],[14,6,324,4],[16,8,292,7],[19,12,330,5],[21,5,340,4],[23,6,310,6],[26,9,332,5],[28,6,325,4],[29,5,288,8],[30,7,315,5]]
 for(const [n,km,p,rpe] of runs){
  const day='2026-12-'+String(n).padStart(2,'0')
  add(day,km,p,rpe,n===29||n===10||n===16?'in':'out')
  const speed=rpe>=6
  plans.push({date:day,eventId:day,category:'RUN',sessionType:speed?'INTERVAL':'ZONE 2',title:speed?'인터벌 러닝':km+' km 이지런',description:speed?'빠른 구간과 회복 구간을 번갈아 달리세요.':'대화할 수 있는 강도로 일정하게 달리세요.',target:'목표 RPE '+rpe})
 }
 plans.push({date:'2026-12-31',eventId:'next',category:'RUN',sessionType:'ZONE 2',title:'6 km 회복런',target:'RPE 4'})
 goals['2026-12-28']={meters:24000,runs:4,task:'이지런 2회 · 인터벌 1회 · 회복런 1회',feedback:'이번 주 18 km를 달렸어요. 남은 6 km는 대화할 수 있는 강도로 편하게 마무리해 주세요.'}
 if(season&&!learned&&new URLSearchParams(location.search).get('example')==='week1'){
   season27=[{effective:today,freq:4,mins:170,days:16,longest:60,experienced:true,rpe_only:false,tt:Math.round(1800000/255)}]
 }
 if(season&&learned){
   season27=[{effective:'2027-01-04',freq:4,mins:170,days:16,longest:60,experienced:true,rpe_only:false}]
   for(let i=0;i<4;i++)for(const [offset,type,pace,rpe,work] of [[0,'ZONE 2',390,3],[1,'THRESHOLD',355,6,315],[3,'FARTLEK',370,6,297],[4,'ZONE 2',397,4]]){
    add(shift('2027-01-04',i*7+offset),5,pace-i*3,rpe)
    Object.assign(entries.at(-1),{session27:type,work_pace27:work?work-i*3:null})
   }
 }
 return {member,plans,race:{name:"BYD HYROX Incheon",race_day:"2027-05-13",end_day:"2027-05-16"},request(p,mode){
   const week=monday(p.day||today)
   if(season&&p.action==='season27')season27=[{...p,effective:today,c_ok:false}]
   const goal=goals[week]??={meters:22000,runs:3,task:'주 3회 러닝',feedback:''}
   if(p.action==='goal') Object.assign(goal,{meters:p.meters,runs:p.runs,task:p.task})
   if(p.action==='note')goal.feedback=p.feedback
   if(p.action==='delete'||p.action==='save'){
    const i=entries.findIndex(e=>e.id===p.id)
    if(i>=0)entries.splice(i,1)
    if(p.action==='save')entries.push({...p,id:p.id||'sample-'+Date.now()})
   }
   return {data:{today,week,manualSurvey:season&&new URLSearchParams(location.search).has("survey"),seasonEligible:season,season27,weeks27,race27:this.mine?.race_day,goal:season?null:{...goal},staff:mode==='coach',visible:true,consent:true,share:true,people:[{id:member.id,name:member.full_name,shared:true}],entries:[...entries].sort((a,b)=>b.day.localeCompare(a.day))}}
 }}
}
export default function RunPreview({initial}){
 const season=initial==="season"
 const [demo]=useState(()=>createDemo(season))
 const [view,setView]=useState(season?"training":initial)
 const [session,play]=useState(null)
 const [hint,setHint]=useState('')
 const [initialDay,setDay]=useState(null)
 const navigate=(id,d)=>{setDay(d||null);setView(id);setHint("");window.history.replaceState(null,"","?runDemo="+(season?"season":id));window.scrollTo(0,0)}
 if(session)return <RunTrainerPage demo member={member} session={session} onClose={()=>play(null)}/>
 const links=[['home','홈'],['stats','회원 통계'],['coach','관리자 통계'],['training','훈련 캘린더']]
 return <div className="member-shell runSample">
  <div className="sampleTag">NTAC　/　테스트 러너 · 가상 데이터 · {season?(learned?"2027.02.01":"2027.01.04"):"2026.12.30"}</div>
  <nav className="sampleNav" aria-label="테스트 화면">{links.filter(([id])=>!season||id!=="coach").map(([id,label])=><a key={id} href={'?runDemo='+(season?'season':id)} aria-current={view===id?'page':undefined}
    onClick={e=>{e.preventDefault();navigate(id)}}>{label}</a>)}</nav>
  <div className={view==='coach'?'manage':'app ntac-run-app'}>
   {hint&&<p role="status">{hint}</p>}
   <RunningHub key={view} mode={view} profile={view==='coach'?coach:member} sample={demo} navigate={navigate} initialDay={initialDay} start={x=>{if(x.season){setDay(x.date);play(x);window.scrollTo(0,0);return}setHint('런트레이너 실행은 실제 회원 화면에서 가능합니다.');window.scrollTo(0,0)}}/>
  </div>
  <p className="sampleTag">이 화면에서 수정한 내용은 새로고침하면 초기화됩니다. 실제 계정에 저장되지 않습니다.</p>
 </div>
}