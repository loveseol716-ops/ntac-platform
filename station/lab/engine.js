// W01. Offsets are seconds from class start. Missing seconds never count towards zone time.
const plans=[
 {name:'Gentle Sweat',sub:'Find Your Pace',windows:[[600,1680],[1710,2310],[2340,2880]]},
 {name:'Bomb Sweat',sub:'Full Throttle',windows:[[600,1320],[1380,2100],[2160,2760]]}
]
function phase(b,t){
 const i=plans[b].windows.findIndex(([s,e])=>t>=s&&t<e)
 const block=i<0?(t<600?'준비':t>=plans[b].windows[2][1]?'종료':'전환'):'ABC'[i]
 const a=t-600,rep=Math.floor(a/120),part=a%120
 const base=!b&&i===0&&a%360>=120
 const sprint=b&&i===0&&part<15
 const recovery=b&&i===0&&!sprint
 const end=600+rep*120+15
 return {i,block,base,sprint,recovery,end,rep,measured:recovery&&t>=end+60,
 label:i<0?block:i===0?(b?sprint?'전력 질주':recovery&&t<end+60?'회복 중':'회복 60초 결과':base?'기본 페이스':'가볍게'):i===1?b?'맨몸 동작':'순환 운동':b?'버피':'페이스 유지'}
}
const valid=v=>Number.isFinite(v)&&v>0&&v<=255
const zone=(v,m)=>valid(v)&&valid(m)?[50,60,70,80,90].filter(x=>v*100>=m*x).length:null
const timeFmt=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
function drop(data,end){
 const a=data[end-1],v=data[end+60]
 return valid(a)&&valid(v)?a-v:null
}
function summary(b,data,max){
 const zones=[0,0,0,0,0,0],blocks=[],recovery=[]
 let sum=0,peak=0,n=0,total=0,base=0,hit=0
 for(const [s,e] of plans[b].windows){
   let count=0,value=0
   for(let t=s;t<e;t++){
     total++
     const v=data[t];if(!valid(v))continue
     n++;count++;sum+=v;value+=v;peak=Math.max(v,peak)
     const z=zone(v,max)
     if(z!=null){zones[z]++;if(phase(b,t).base){base++;if(z===3)hit++}}
   }
   blocks.push({avg:count?Math.round(value/count):null,seconds:count,duration:e-s})
 }
 if(b)for(let r=0;r<6;r++)recovery.push(drop(data,615+r*120))
 const measured=recovery.filter(Number.isFinite)
 return {n,total,zones,blocks,coverage:Math.round(n*100/total),avg:n?Math.round(sum/n):null,peak:peak||null,
 target:base>=576?Math.round(hit*100/base):null,hit,base,recovery,recovered:measured.length?Math.round(measured.reduce((a,v)=>a+v,0)/measured.length):null}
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
 const {n,total,zones,blocks,coverage,avg,peak,target,recovery}=result
 storage.setItem(key,JSON.stringify({n,total,zones,blocks,coverage,avg,peak,target,recovery}))
}
if(typeof module!=='undefined')module.exports={plans,phase,zone,drop,summary,suggestion,retain}
