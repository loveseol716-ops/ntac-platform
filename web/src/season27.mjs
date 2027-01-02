import {shift} from './runMetrics.mjs'
export const start27='2027-01-04', end27='2027-05-16'
export const weekDay=i=>shift(start27,i*7)
export const index27=d=>Math.floor((Date.parse(d)-Date.parse(start27))/604800000)


// 월·금은 분, 나머지는 초
const mon=[[15,20,25,35,45],[15,20,30,35,50],[20,25,30,40,55],[15,20,25,30,40],[20,25,30,40,55],[20,25,30,40,55],[20,30,35,45,60],[15,20,25,35,45],[20,30,35,45,60],[20,30,35,50,65],[15,20,25,35,45],[15,20,25,35,45],[20,25,30,40,55],[20,30,35,45,60],[25,30,35,50,65],[20,25,30,40,50],[20,30,35,45,60],[15,20,20,30,40]]
const fri=[[20,30,35,50,65],[25,30,35,50,65],[25,35,40,55,70],[20,25,30,40,55],[25,35,40,55,70],[25,35,45,60,75],[30,40,45,65,80],[20,30,35,45,60],[30,40,45,65,85],[30,40,50,70,90],[20,30,35,45,60],[20,30,35,45,60],[25,35,45,60,75],[30,40,50,70,85],[30,45,55,75,95],[25,35,40,55,70],[30,40,50,65,85],[15,25,30,40,50]]
// 화요일 구간(분), 목요일 빠른 구간/회복 구간(초). B와 C는 강한 구간을 공유
const rows=[
['리듬 적응','2+2','3+3+3','4+4+4','5+5+5','짧은 변속','20/100*4','30/90*5','30/90*6','60/120*6','첫 반복과 마지막 반복의 보폭을 비슷하게 유지'],
['반복 누적','2+2+2','3+4+3','5+5+5','6+6+6','계단 상승','20/100 30/90 40/80 30/90','30/90 45/75 60/90 45/75 30/90','30/90 45/75 60/60 75/45 60/60 45/75 30/90','30/150 45/135 60/120 75/105 90/90 75/105 60/120 45/135','속도를 올리지 않고 빠른 구간만 길게'],
['지속 시간','3+3','4+4+4','6+6+6','7+7+7','긴 구간과 짧은 구간','30/90 45/105 30/90 45/105','60/120 30/90 60/120 30/90 60/120','90/90 30/150 90/90 30/150 90/90 30/150','120/120 60/180 120/120 60/180 120/120 60/180 120/120','긴 구간에서도 어깨 긴장 풀기'],
['회복','2+2','3+3','5+5','6+6','가벼운 가속','15/105*3','20/100*4','30/90*5','30/120*6','빠르게 끝내지 말고 여유 남기기'],
['역치 누적','2+2+2','4+4+4','5+5+5+5','6+6+6+6','피라미드','20/100 40/80 60/120 40/80 20/100','30/120 60/120 90/120 60/120 30/120','60/120 90/90 120/120 90/90 60/120','60/120 90/120 120/120 150/150 120/120 90/120 60/120','정점 이후 리듬을 안정적으로 낮추기'],
['일정한 속도','3+3+2','5+5+4','7+7+7','8+8+8','회복 단축','30/120 30/105 30/90 30/75','45/135 45/120 45/105 45/90 45/75','60/120 60/105 60/90 60/75 60/120 60/105 60/90 60/75','90/150 90/120 90/90 90/60 90/150 90/120 90/90 90/60','회복이 짧아져도 질주하지 않기'],
['긴 반복','3+3+3','5+5+5','8+8+8','10+9+8','분할 피라미드','30/90 60/120 30/90 60/120','45/105 90/120 45/105 45/105 90/120 45/105','60/120 120/120 60/120 60/120 120/120 60/120','90/150 150/150 180/120 150/150 90/150 150/150 180/120','두 번째 묶음도 같은 강도로'],
['회복','2+2','4+4','5+5+5','6+6+5','짧은 리듬','20/100*3','30/120*4','45/135*5','60/120*6','회복 구간에서 대화가 가능하도록'],
['밀도 향상','3+3+2','4+4+4+4','6+6+6+6','7+7+7+7','교대 변속','30/90 60/120 30/90 60/120','60/90 90/120 60/90 90/120 60/90','120/120 60/120 120/120 60/120 120/120 60/120','180/120 90/150 180/120 90/150 180/120 90/150 180/120','짧은 반복에서 속도를 과하게 올리지 않기'],
['페이스 유지','3+3+3','6+6+5','9+9+9','10+10+10','내림차순','60/120 45/105 30/90 20/100','90/120 75/105 60/90 45/105 30/120','150/120 120/105 90/90 150/120 120/105 90/90','180/120 150/105 120/90 90/75 180/120 150/105 120/90 90/75','마지막까지 일정한 자세 유지'],
['측정 지원 ①','2+2','3+3','5+5','5+5+5','가벼운 리듬','15/105*3','20/100*4','30/90*5','40/140*5','스웻 측정 우선. 겹치면 편안하게 조깅'],
['측정 지원 ②','2+2','4+4','6+6','7+7','짧은 사다리','15/105 20/100 15/105','20/100 30/90 30/90 20/100','20/100 30/90 40/80 40/80 30/90 20/100','30/150 45/135 60/120 60/120 45/135 30/150','근력 측정 전후 하체 피로를 우선 고려'],
['리듬 재진입','2+3+2','4+5+4','6+9+6','7+10+7','두 번의 상승','20/100 40/110 20/100 40/110','30/120 60/120 90/120 30/120 60/120 90/120','60/120 90/90 120/90 60/120 90/90 120/90','90/150 120/120 150/120 180/120 90/150 120/120 150/120 180/120','질주보다 목표 페이스로 부드럽게 복귀'],
['회복 중 리듬','3+3+3','5+5+5','8+8+8','12+8+7','회복 시간 변화','45/135 45/120 45/105 45/90','75/135 75/105 75/90 75/135 75/105','120/120 120/90 120/75 120/120 120/90 120/75','150/150 150/120 150/90 150/75 150/150 150/120 150/90 150/75','회복이 부족하면 다음 빠른 구간을 늦추기'],
['최대 볼륨','3+4+3','6+6+6','9+9+9','10+10+10','레이스 리듬','60/120*4','90/120*5','180/120*5','180/120*7','첫 세트와 마지막 세트의 페이스 비교'],
['회복','2+3','4+5','6+6+6','7+7+6','짧은 변속','20/100*3','30/120*4','60/120*5','60/120*7','피로를 남기지 않고 마무리'],
['실전 리허설','4+4','8+8','12+12','14+14','긴 변속','60/120 30/90 60/120 30/90','120/120*4','180/120*5','240/120*6','빠른 구간은 통제 가능한 대회 러닝 강도'],
['감량','2+2','3+3','5+5','6+6','리듬 깨우기','15/105*2','20/100*3','30/90*4','60/120*4','가볍게 마치고 추가 세트 생략']
]

export const names=['Lv.1 입문','Lv.2 기초','Lv.3 중급','Lv.4 B 상급','Lv.4 C 확장']
export const fmt=s=>s%60?(s>=60?Math.floor(s/60)+'분 ':'')+s%60+'초':s/60+'분'
const sum=a=>a.reduce((x,y)=>x+y,0)
export const phase=i=>i<4?'BASE':i<8?'BUILD 1':i<12?'BUILD 2':i<16?'SPECIFIC':i===16?'PEAK':'TAPER'
const light=i=>[3,7,10,11,15,17].includes(i)
function week(i,l,n,alt=false){
const r=rows[i],x=Math.min(l,3),t=r[1+x].split('+').map(Number),f=r[6+x].split(' ').flatMap(a=>{const [b,k]=a.split('*');return Array(+(k||1)).fill(b.split('/').map(Number))})
const wu=[7,8,10,10,20][l],cd=[5,5,5,5,10][l],easy=(wu+cd)*60
const sessions=[mon[i][l]*60,easy+60*sum(t)+120*(t.length-1),easy+sum(f.map(sum)),fri[i][l]*60]
const ids=n===4?[0,1,2,3]:n===3?(alt?[0,2,3]:[0,1,3]):l<2?[0,3]:alt?[0,2]:[1,3]
const total=sum(ids.map(j=>sessions[j]))
const fast=sum(f.map(a=>a[0]))
const quality=(ids.includes(1)?60*sum(t):0)+(ids.includes(2)?fast:0)
const th=l===0?'4–5':light(i)?'5–6':l===1?'5–6':i<4?'6':'7'
const fa=l===0?'4–5':light(i)?'5–6':l===1?'5–6':i<4?'6':i===16?'7':'7–8'
return {i,r,t,f,wu,cd,ids,sessions,total,quality,fast,th,fa}}

const w=i=>'W'+String(i+1).padStart(2,'0')
const plan=(i,l,n)=>week(i,l,n,[1,5,8,11,13,16].includes(i))

const sec=x=>Math.round(x/5)*5
const show=x=>Math.floor(x/60)+'′'+String(x%60).padStart(2,'0')+'″'
const base=(l,n,i=0)=>{let s=plan(i,l,n);return [s.total/60,Math.max(...s.ids.map(k=>s.sessions[k]))/60]}
export function level(n,v,m,c){let l=-1;for(let j=0;j<5;j++){let [a,b]=base(j,n);if(v>=a&&m>=b)l=j}return c<4*n&&l>0?l-1:l}
const isQuality27=type=>type==='THRESHOLD'||type==='FARTLEK'
const MIN_PACE_SAMPLES27=3
const clamp27=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
// One completed training day is one observation, even if the activity was imported twice.
function uniqueTrainingDays27(rows){
 const days=new Set(),sessions=new Set()
 return [...rows].sort((a,b)=>b.day.localeCompare(a.day)).filter(row=>{
   const session=row.session||row.day
   if(days.has(row.day)||sessions.has(session))return false
   days.add(row.day);sessions.add(session)
   return true
 })
}
// Only measured work intervals inform automatic pace corrections.
export function estimate27(entries,type,date,effort){
 if(!isQuality27(type))return null
 const from=shift(date,-84)
 const rows=uniqueTrainingDays27((entries||[]).filter(e=>e.source27!=='plan'&&e.session27===type&&e.day>=from&&e.day<date&&(!e.scheduled27||e.scheduled27<date)&&
   e.seconds>=300&&e.meters>0&&e.rpe>=1&&e.rpe<=10)
   .map(e=>({day:e.day,session:e.scheduled27||e.trainer,rpe:e.rpe,pace:e.work_pace27}))
   .filter(e=>e.pace>=120&&e.pace<=900)).slice(0,12).reverse()
 const n=rows.length
 if(n<MIN_PACE_SAMPLES27)return null
 const clip=(v,r)=>Math.max(-r,Math.min(v,r))
 const values=rows.map(e=>e.pace*(1+.015*clip(e.rpe-effort,3)))
 const sorted=[...values].sort((a,b)=>a-b)
 const mid=(sorted[Math.floor(n/2)]+sorted[Math.floor((n-1)/2)])/2
 let avg=mid
 for(const v of values)avg+=.15*clip(v-avg,.08*mid)
 const width=Math.max(10,avg*(n<4?.06:n<8?.04:.03),sorted[Math.floor(.75*n)]-sorted[Math.floor(.25*n)])
 if(width>avg*.2)return null
 return {n,avg,values,label:(n<8?'추천 ':'최근 기록 기반 ')+show(sec(avg-width))+'–'+show(sec(avg+width))+' /km'}
}

export function ttMeters(value){
 if(!/^(?:0?[2-9]|1[0-4]):[0-5][0-9]$|^15:00$/.test(value))return null
 const [m,s]=value.split(':').map(Number)
 const meters=Math.round(1800000/(m*60+s))
 return meters<=13000?meters:null
}
// TT is stored as metres covered in 30 minutes. Compare whole seconds per km.
export function ttLevel(meters){
 if(!Number.isFinite(meters)||meters<1000||meters>13000)return null
 const pace=Math.round(1800000/meters)
 return pace<=240?4:pace<=280?3:pace<=330?2:pace<=390?1:0
}
export function tier(p){
 const byPace=p.rpe_only?null:ttLevel(p.tt)
 const initial=byPace??level(p.freq,p.mins,p.longest,p.days)
 const selected=Number.isInteger(p.selected_level)&&p.selected_level>=0&&p.selected_level<=3
 const rank=p.rpe_only?Math.min(initial,0):initial>=0&&selected?p.selected_level:initial
 return {rank,l:Math.min(rank,p.c_ok?4:3)}
}
export const title27=i=>i===18?'W19 · RACE':w(i)+' · '+phase(i)+' · '+rows[i][0]
// Display guidance only. Keep the unrounded model estimate for future calculations.
export function band27(pace,effort){
 if(!pace)return null
 const width=effort<=4?10:5
 const fast=Math.max(120,sec(pace)-width),slow=sec(pace)+width
 const clock=t=>Math.floor(t/60)+':'+String(t%60).padStart(2,'0')
 return {pace:clock(fast)+'–'+clock(slow),speed:(3600/slow).toFixed(1)+'–'+(3600/fast).toFixed(1)}
}
const thresholdCurve=[[180,1.02],[300,1.04],[480,1.06],[600,1.07],[900,1.08],[1200,1.09]]
const fartlekCurve=[[20,.90],[30,.92],[45,.94],[60,.96],[90,.98],[120,1],[180,1.02],[240,1.04]]
function interpolate(points,x){
 if(x<=points[0][0])return points[0][1]
 for(let i=1;i<points.length;i++){
   const [a,b]=points[i-1],[c,d]=points[i]
   if(x<=c)return b+(d-b)*(x-a)/(c-a)
 }
 return points.at(-1)[1]
}
export function workFactor(type,time,recovery){
 if(type==='THRESHOLD')return interpolate(thresholdCurve,time)
 const ratio=Math.max(.5,Math.min(2,recovery/time))
 return interpolate(fartlekCurve,time)+.04*(2-ratio)
}
// Use only completed, earlier sessions of the same type. A linked activity replaces the timer response.
// Rough seconds/km defaults for time-only sessions without measured pace.
function baseline27(level,effort){
 const base=level<0?570:[420,390,360,330,300][level]
 return Math.round(base*[0,0,1.35,1.24,1.17,1.12,1.07,1.03,1][effort])
}
export function completion27(x,rpe){
 const {steps,targetRpeMin:low27,targetRpeMax:high27}=x.trainer
 const meters=Math.round(steps.reduce((m,s)=>m+1000*s.time/(s.pace||baseline27(s.phase==='Run / Walk'?-1:x.level,s.effort)),0))
 return {action:'complete27',day:x.date,kind:'unknown',source27:'plan',meters,seconds:x.duration,rpe,low27,high27,title:x.title,
   session27:['ZONE 2','THRESHOLD','FARTLEK'].includes(x.sessionType)?x.sessionType:null}
}
function responseSamples27(entries,type,date,trainer=[]){
 if(!isQuality27(type))return []
 const from=shift(date,-84)
 entries=entries||[]
 const linked=new Set(entries.map(e=>e.trainer).filter(Boolean))
 const prior=entries.filter(e=>e.session27===type&&e.rpe>=1&&e.rpe<=10&&e.day>=from&&e.day<date&&(!e.scheduled27||e.scheduled27<date))
 const scores=prior.map(e=>{
   const saved=trainer.find(t=>t.id===e.trainer)
   const goal=e.low27??saved?.target_rpe_min??6
   return {day:e.day,session:e.scheduled27||saved?.program_id?.slice(5)||e.trainer,delta:e.rpe-Math.max(goal,Math.min(e.rpe,e.high27??saved?.target_rpe_max??goal))}
 })
 for(const t of trainer){
   if(linked.has(t.id)||!t.program_id?.startsWith('ic27-')||!t.target_rpe_min||!(t.actual_rpe>=1&&t.actual_rpe<=10))continue
   const scheduled=t.program_id.slice(5),time=Date.parse(t.completed_at)
   const day=Number.isFinite(time)?new Date(time+9*3600000).toISOString().slice(0,10):scheduled
   const name=t.program_name||''
   const kind=name.startsWith('Threshold')?'THRESHOLD':name==='Fartlek'?'FARTLEK':null
   if(kind!==type||day<from||day>=date||scheduled>=date)continue
   scores.push({day,session:scheduled,delta:t.actual_rpe-Math.max(t.target_rpe_min,Math.min(t.actual_rpe,t.target_rpe_max??t.target_rpe_min))})
 }
 return uniqueTrainingDays27(scores)
}
function response27(samples){
 const last=samples.slice(0,4)
 if(last.length<MIN_PACE_SAMPLES27)return 0
 // Require a repeated directional signal rather than one unusually easy/hard day.
 const positive=last.filter(t=>t.delta>0).length,negative=last.filter(t=>t.delta<0).length
 if(Math.max(positive,negative)<=last.length/2)return 0
 const ordered=last.map(t=>t.delta).sort((a,b)=>a-b)
 const median=(ordered[Math.floor(ordered.length/2)]+ordered[Math.floor((ordered.length-1)/2)])/2
 return clamp27(.01*median,-.02,.03)
}
function measuredCorrection27(tt,est,type){
 if(!tt||!est)return 0
 const neutral=type==='FARTLEK'?.96:1.04
 const deviations=est.values.map(p=>p/tt-neutral)
 const positives=deviations.filter(v=>v>.005).length,negatives=deviations.filter(v=>v<-.005).length
 const raw=est.avg/tt-neutral
 if((raw>0?positives:negatives)<=deviations.length/2)return 0
 return clamp27(raw*Math.min(.6,est.n/10),-.04,.04)
}
// Zone 2 never learns from easy-run data or RPE-only estimates. Both quality types
// need independent measured evidence and must agree before a modest TT-based shift.
export function zone2Correction27(entries,tt,date){
 if(!tt)return 0
 const types=['THRESHOLD','FARTLEK']
 const corrections=types.map(type=>measuredCorrection27(tt,estimate27(entries,type,date,6),type))
 if(!corrections.every(x=>x>0)&&!corrections.every(x=>x<0))return 0
 return clamp27(.5*sum(corrections)/2,-.02,.02)
}
// Select only from the approved week's four slots. The training history
// window ends before Monday, including when a session was done off schedule.
function chooseWeek(i,p,l,ids,entries,results){
 const start=weekDay(i),from=shift(start,-28),recent=shift(start,-7)
 const history=new Map(),locked=new Set()
 const days=[0,1,3,4].map(n=>shift(start,n))
 function record(date,day,type,rpe,high){
   if(!['ZONE 2','THRESHOLD','FARTLEK'].includes(type))return
   if(days.includes(date))locked.add(days.indexOf(date))
   // Easy runs still lock completed calendar slots, but never drive adaptation.
   if(!isQuality27(type))return
   if(!day||day<from||day>=start||date>=start||!rpe)return
   history.set(date,{day,type,delta:high>0?rpe-high:0})
 }
 const linked=new Set(entries.map(e=>e.trainer).filter(Boolean))
 for(const t of results){
   if(linked.has(t.id)||!t.program_id?.startsWith('ic27-'))continue
   const date=t.program_id.slice(5),name=t.program_name||''
   const type=name.startsWith('Threshold')?'THRESHOLD':name==='Fartlek'?'FARTLEK':name.endsWith('Zone 2')?'ZONE 2':null
   const time=Date.parse(t.completed_at)
   const actual=Number.isFinite(time)?new Date(time+9*3600000).toISOString().slice(0,10):date
   record(date,actual,type,t.actual_rpe,t.target_rpe_max??t.target_rpe_min)
 }
 for(const e of entries){
   const t=e.trainer&&results.find(x=>x.id===e.trainer)
   record(e.scheduled27||e.day,e.day,e.session27,e.rpe,e.high27??t?.target_rpe_max??e.low27)
 }
 const logs=[...history.values()]
 const over=logs.filter(x=>x.day>=recent&&x.delta>0)
 // A single tough day must not change the following week's prescribed pace.
 const ease=uniqueTrainingDays27(logs).length>=MIN_PACE_SAMPLES27&&uniqueTrainingDays27(over).length>=2
 const base=l<2||p.rpe_only
 const freq=p.freq
 const quality=uniqueTrainingDays27(logs)
 let target=ids.includes(2)?2:1
 let reason=''
 if(freq===2&&(base||ease)){
   ids=[0,3]
   reason=base?'기초 지구력을 위해 편한 러닝 두 번을 배정했어요.':'지난주 역치주·변속주 RPE가 높아 이번 주는 Zone 2 두 번으로 조정했어요.'
 }else if(freq<4){
   if(!base&&!ease&&!light(i)&&i<17&&quality.length>=2&&quality[0].type===quality[1].type){
     target=quality[0].type==='THRESHOLD'?2:1
     reason=target===2?'최근 역치주를 두 번 연속 마쳐 이번 주는 Fartlek으로 변속을 연습해요.':'최근 변속주를 두 번 연속 마쳐 이번 주는 Threshold로 페이스 유지를 연습해요.'
   }
   ids=freq===3?[0,target,3]:target===2?[0,2]:[1,3]
   if(!reason&&!ease&&l>=0&&!p.rpe_only)reason=target===2?'이번 주는 Fartlek으로 변속을 연습해요.':'이번 주는 Threshold로 페이스 유지를 연습해요.'
 }
 // Backfilled records must not move a session that already has a result.
 if([...locked].some(j=>!ids.includes(j))){
   const options=freq===3?[[0,1,3],[0,2,3]]:[[1,3],[0,2],[0,3]]
   const keep=options.find(row=>[...locked].every(j=>row.includes(j)))
   if(keep){ids=keep;reason='이미 기록한 훈련 일정을 유지했어요.'}
 }
 if(l<0||p.rpe_only)reason='걷기와 조깅을 번갈아 하며 연속으로 달리는 시간을 늘려요.'
 const reduce=ease&&ids.some(j=>j===1||j===2)&&l>=0&&!p.rpe_only
 if(reduce)reason='최근 역치주·변속주 RPE가 반복해서 높았어요. 충분한 기록이 있는 유형의 강도를 낮춰요.'
 return {ids,reduce,reason}
}
export function sessions27(i,p,config={},race,entries=[]){
 if(!p||i<0||i>18||config.active===false)return []
 // ntac_runs returns null before consent or when no runs have been saved.
 entries = entries ?? []
 const l=p.preview??tier(p).l,k=Math.max(0,l),start=weekDay(i),novice=l<=0||!p.experienced||p.rpe_only
 const a=i===18?null:plan(i,k,p.freq)
 const selection=a?chooseWeek(i,p,l,a.ids,entries,config.results||[]):null
 const adjust=s=>Math.max(5,5*Math.round(s*(config.volume??100)/500))
 const tt=p.rpe_only?null:p.tt?Math.round(1800000/p.tt):null
 const short=s=>[Math.floor(s/60)?Math.floor(s/60)+' min':'',s%60?s%60+' sec':''].filter(Boolean).join(' ')
 const build=(date,type,title,total,work=[],optional=false)=>{
   const easy=work.length===0
   const change=config.intensity?.[date]||0
   const observations=isQuality27(type)?responseSamples27(entries,type,date,config.results||[]):[]
   const reduced=!easy&&selection?.reduce&&observations.length>=MIN_PACE_SAMPLES27
   const canPush=!reduced&&!novice&&!easy&&!light(i)&&i<17&&!config.effort&&k>=2
   const offset=(reduced?Math.min(-1,(config.effort||0)-1):(config.effort||0))+Math.min(canPush?1:0,Math.max(-1,change))
   const steps=[]
   const indirect=tt&&l>=0&&i!==18?zone2Correction27(entries,tt,date):0
   const measured=isQuality27(type)&&!p.rpe_only&&l>=0&&i!==18?estimate27(entries,type,date,6):null
   const add=(section,phase,time,rpe,round='',rest=0)=>{
     const main=section==='Main'&&phase!=='Recovery'
     const effort=main?Math.max(2,Math.min(8,rpe+offset)):2
     const quality=main&&!easy
     const fast=quality&&type==='FARTLEK'
     const top=fast&&!novice&&k>=2?Math.min(9,effort+1):effort
     const est=quality?measured:null
     const ref=tt&&l>=0&&i!==18?tt*(1+(quality?0:indirect))*[0,0,1.35,1.24,1.17,1.12,1.07,1.03,1][effort]:null
     let pace=est?Math.round(est.avg):ref?Math.round(ref):null
     const feedback=quality?response27(observations):0
     // Never feed planned kilometres back as measured observations. Without TT,
     // establish a provisional RPE-based pace only after three distinct sessions.
     const provisional=quality&&!pace&&!p.rpe_only&&l>=0&&i!==18&&observations.length>=MIN_PACE_SAMPLES27
     if(provisional)pace=baseline27(l,effort)
     if(quality&&pace){
       const factor=workFactor(type,time,rest)
       const neutral=fast?.96:1.04
       // Prior work averages anchor the baseline, never a mixed-session total.
       const base=tt||(est?est.avg/neutral:baseline27(l,8))
       const correction=measuredCorrection27(tt,est,type)
       const cycle=novice?.12:k===1?.06:light(i)||i===17?.05:i<4?0:-.01
       const calculated=sec(base*(factor+cycle+correction+feedback))-offset*sec(base*.03)
       pace=Math.max(120,calculated,novice||k===1||light(i)||i===17?sec(base*[0,0,1.35,1.24,1.17,1.12,1.07,1.03,1][effort]):0)
     }
     const source=provisional?'임시':est?'추천':ref?(!quality&&indirect?'TT 간접 보정':quality&&(feedback||measuredCorrection27(tt,est,type))?'추천':'TT 참고'):''
     steps.push({section,phase,time,effort,top,round,pace,band:band27(pace,effort),source,target:'RPE '+effort+(top===effort?'':'–'+top),
       message:effort<=2?'Walk or jog easily':effort<=4?'Keep a conversational pace':'Stay smooth and controlled'})
   }
   const warm=easy?Math.min(300,Math.floor(total/20)*5):wu*60
   const cool=easy?Math.min(300,Math.floor(total/20)*5):cd*60
   add('Warm-Up','Easy Jog / Walk',warm,2)
   if(easy)add('Main',l<0||p.rpe_only?'Run / Walk':i===18?'Easy Jog':'Steady Run',total-warm-cool,i===18||l<0?2:3)
   else work.forEach(([seconds,recovery,rpe],j)=>{
     const round=(j+1)+' / '+work.length
     add('Main',type==='FARTLEK'?'Fast':'Threshold',seconds,rpe,round,recovery)
     if(recovery)add('Main','Recovery',recovery,2,round)
   })
   add('Cool Down','Easy Jog / Walk',cool,2)
   const duration=sum(steps.map(x=>x.time))
   const hard=steps.filter(x=>x.section==='Main'&&x.phase!=='Recovery')
   const min=Math.min(...hard.map(x=>x.effort)),max=Math.max(...hard.map(x=>x.top))
   const first=hard[0]
   const keyPoint=i===18?'짧고 편하게 마치세요. 다리가 무거우면 쉬어도 좋아요.':
     l<0||p.rpe_only?'걷기와 조깅을 번갈아 하세요. 숨이 차면 걷는 시간을 늘려요.':
     type==='THRESHOLD'?'첫 반복은 여유 있게 시작하고, 마지막까지 같은 페이스를 유지하세요.':
     type==='FARTLEK'?'빠른 구간은 부드럽게 가속하고, 회복 구간에서 호흡을 가다듬으세요.':
     title==='Long Zone 2'?'후반에도 대화할 수 있게 초반은 범위의 느린 쪽에서 시작하세요.':
     '문장으로 대화할 수 있는 속도를 유지하세요. 숨이 차면 속도를 낮춰요.'
   const sections=['Warm-Up','Main','Cool Down'].map(section=>{
     const group=steps.filter(x=>x.section===section)
     const recovery=group.filter(x=>x.phase==='Recovery')
     const same=list=>list.every(x=>x.time===list[0].time&&x.effort===list[0].effort)
     const compact=section==='Main'&&hard.length>1&&recovery.length&&same(hard)&&same(recovery)
     const sequence=section==='Main'&&recovery.length>0
     const rounds=sequence?work.map(([time,rest],j)=>{
       const active=hard[j]
       const pause=rest?recovery[j]:null
       return {num:j+1,rows:[active,...(pause?[pause]:[])].map(x=>({...x,interval:short(x.time)}))}
     }):[]
     const rows=(compact?[first,recovery[0]]:group).map(x=>({...x,interval:short(x.time)}))
     const visible=compact?rounds.slice(0,1):rounds
     const note=sequence&&recovery.length<hard.length?'마지막 반복은 회복 없이 바로 Cool Down으로 넘어가세요.':''
     const label=sequence?hard.length+' Rounds':''
     const detail=x=>x.interval+' '+x.phase+' · '+x.target+(x.band?' · '+x.band.pace+'/km · '+x.band.speed+' km/h':'')
     const items=sequence?[label,...visible.map(g=>(compact?'':g.num+'. ')+g.rows.map(detail).join(' → ')),...(note?[note]:[])]:rows.map(detail)
     return {title:section,items,rows,rounds:visible,label,note,compact:!!compact}
   })
   const id='ic27-'+date
   const target=short(duration)+' · RPE '+min+(max!==min?'–'+max:'')+(first.pace?' · '+first.source+' '+first.band.pace+'/km':'')
   return {assignmentReason:selection?.reason,category:'RUN',date,title,sessionType:type,target,eventId:id,sessionId:id,season:true,optional,duration,
     keyPoint,summary:short(duration)+' · RPE '+min+(max!==min?'–'+max:''),sections,canPush,level:l,intensity:Math.min(canPush?1:0,change),adjustable:l>=0&&i!==18,
     trainer:{key:id,title,main:sections[1],buttonSubtitle:short(duration)+' · '+(l<0?'Run / Walk':names[l]),description:keyPoint,
       targetRpeMin:hard.at(-1).effort,targetRpeMax:hard.at(-1).top,steps,base:tt,season:true}}
 }
 if(i===18){
   const d=race>='2027-05-13'&&race<=end27?race:'2027-05-13'
   return [[12,10],[15,12],[20,15],[25,15],[25,20]][k].map((m,j)=>build(shift(d,j?-1:-3),'ZONE 2',j?'D-1 · Optional Jog':'D-3 · Easy Run',adjust(m*60),[],!!j))
 }
 const {t,f,wu,cd}=a,{ids}=selection
 // Swapping a quality session for two easy runs must not increase total time.
 // Use the original scaled intervals, including between-rep rests.
 let easyTimes=[adjust(a.sessions[0]),adjust(a.sessions[3])]
 if(ids.length===2&&ids[0]===0&&ids[1]===3&&!a.ids.every(j=>ids.includes(j))){
   const original=a.ids.includes(1)
     ? easyTimes[1]+(wu+cd)*60+sum(t.map(v=>adjust(v*60)))+120*(t.length-1)
     : easyTimes[0]+(wu+cd)*60+sum(f.map(([s,e])=>adjust(s)+e))
   const ratio=Math.min(1,original/sum(easyTimes))
   if(ratio<1){
     const shortTime=Math.min(easyTimes[0],Math.round(easyTimes[0]*ratio/60)*60)
     easyTimes=[shortTime,Math.min(easyTimes[1],original-shortTime)]
   }
 }
 return ids.map(j=>{
   const date=shift(start,[0,1,3,4][j])
   if(l<0||p.rpe_only)return build(date,'적응','Run / Walk',adjust(600))
   if(j===0||j===3)return build(date,'ZONE 2',j?'Long Zone 2':'Short Zone 2',easyTimes[j===0?0:1])
   if(j===1)return build(date,'THRESHOLD',novice||l===1?'Threshold Prep':'Threshold',0,
     t.map((v,n)=>[adjust(v*60),n===t.length-1?0:120,novice?4:light(i)||l===1?5:i<4?6:7]))
   return build(date,'FARTLEK','Fartlek',0,f.map(([s,e])=>[adjust(s),e,novice?4:light(i)||l===1?5:i<4?6:i===16||s>90?7:8]))
 })
}
export function withProfileTT(p,seconds){
 if(!p||p.tt||p.rpe_only||!seconds)return p
 return {...p,tt:Math.round(1800000/seconds)}
}
export const memberAt=(data,d)=>withProfileTT(data.season27?.filter(p=>p.effective<=d).at(-1),data.tt27)
export function assigned27(data,other,intensity={}){
 const preview=!data.season27?.length&&data.seasonEligible&&data.today<start27
 if(!preview&&!data.season27?.length)return other
 const added=(data.weeks27||[]).flatMap(rule=>{
   const p=preview?{freq:4,preview:3,experienced:true}:memberAt(data,rule.monday)
   if(!p||!rule.active)return []
   return sessions27(index27(rule.monday),withProfileTT(p,data.tt27),{...rule,intensity,results:data.results27},data.race27,data.entries)
 })
 return [...other.filter(x=>x.date<(preview?start27:data.season27[0].effective)||x.date>end27),...added].sort((a,b)=>a.date.localeCompare(b.date))
}
