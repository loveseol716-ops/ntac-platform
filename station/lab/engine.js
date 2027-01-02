// W01. Offsets are seconds from class start. Missing seconds never count towards zone time.
const plans=[
 {name:'Gentle Sweat',sub:'Find Your Pace',windows:[[600,1680],[1710,2310],[2340,2880]]},
 {name:'Bomb Sweat',sub:'Full Throttle',windows:[[600,1320],[1380,2100],[2160,2760]]}
]
function phase(b,t){
 const i=plans[b].windows.findIndex(([s,e])=>t>=s&&t<e)
 const block=i<0?(t<600?'준비':t>=plans[b].windows[2][1]?'종료':'전환'):'ABC'[i]
 return {i,block,label:block}
}
const valid=v=>Number.isFinite(v)&&v>0&&v<=255
const zone=(v,m)=>valid(v)&&valid(m)?[50,60,70,80,90].filter(x=>v*100>=m*x).length:null
const timeFmt=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
// One slot per elapsed second, including transitions and warm-up.
function summary(b,data,max,total=3000){
 const zones=[0,0,0,0,0,0]
 let sum=0,peak=0,n=0
 for(let t=0;t<total;t++){
  const v=data[t]
  if(!valid(v))continue
  n++;sum+=v;peak=Math.max(v,peak)
  const z=zone(v,max)
  if(z!==null)zones[z]++
 }
 return {b,n,total,zones,coverage:total?Math.floor(n*100/total):0,avg:n?Math.round(sum/n):null,
 peak:peak||null,high:n&&valid(max)?zones[4]+zones[5]:null}
}
function compare(a,prior){
 return a.b===prior.b&&a.total===prior.total&&Math.min(a.coverage,prior.coverage)>=90
    &&a.high!==null&&prior.high!==null? a.high-prior.high:null
}
// Conservative review candidate only. Require comparable completed efforts, no substitutions for missing actuals.
function suggestion(history){
 const rows=history.slice(-3),last=rows.at(-1)
 if(rows.length<3||rows.some(r=>!r.actual||!r.verified||r.coverage<90||!r.hr||!r.rpe||r.rpe>6||r.task!==last.task||r.seconds!==last.seconds||r.sport!==last.sport||Math.abs(r.actual-last.actual)>1)||new Set(rows.map(r=>r.day)).size!==3)return null
 if(rows[0].hr-last.hr<5||rows[0].hr<=rows[1].hr||rows[1].hr<=last.hr||last.rpe>rows[0].rpe)return null
 return last.actual-(last.sport==='Run'?3:2)
}
function retain(storage,key,result,allowed){
 if(!allowed){storage.removeItem(key);return}
 const {b,n,total,zones,coverage,avg,peak,high}=result;storage.setItem(key,JSON.stringify({b,n,total,zones,coverage,avg,peak,high}))
}
if(typeof module!=='undefined')module.exports={plans,phase,zone,summary,compare,suggestion,retain}
