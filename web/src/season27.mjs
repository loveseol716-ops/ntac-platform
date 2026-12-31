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
// Estimate from the member's earlier sessions only. Rebuild after edits/deletions.
export function estimate27(entries,type,date,effort,work=false){
 const from=shift(date,-84)
 const rows=(entries||[]).filter(e=>e.session27===type&&e.day>=from&&e.day<date&&
   e.seconds>=300&&e.meters>0&&e.rpe>=1&&e.rpe<=10)
   .map(e=>({day:e.day,rpe:e.rpe,pace:work?e.work_pace27:1000*e.seconds/e.meters}))
   .filter(e=>e.pace>=120&&e.pace<=900)
   .sort((a,b)=>a.day.localeCompare(b.day)).slice(-12)
 const n=rows.length
 if(!n)return null
 const clip=(v,r)=>Math.max(-r,Math.min(v,r))
 const values=rows.map(e=>e.pace*(1+.015*clip(e.rpe-effort,3)))
 const sorted=[...values].sort((a,b)=>a-b)
 const mid=(sorted[Math.floor(n/2)]+sorted[Math.floor((n-1)/2)])/2
 let avg=mid
 for(const v of values)avg+=.35*clip(v-avg,.08*mid)
 const width=Math.max(10,avg*(n<4?.06:n<8?.04:.03),sorted[Math.floor(.75*n)]-sorted[Math.floor(.25*n)])
 if(width>avg*.2)return null
 return {n,avg,label:(n<4?'임시 ':n<8?'추천 ':'최근 기록 기반 ')+show(sec(avg-width))+'–'+show(sec(avg+width))+' /km'}
}

export function ttMeters(value){
 if(!/^(?:0?[2-9]|1[0-4]):[0-5][0-9]$|^15:00$/.test(value))return null
 const [m,s]=value.split(':').map(Number)
 const meters=Math.round(1800000/(m*60+s))
 return meters<=13000?meters:null
}
function ttCue(tt,e){
 const pct=[0,0,0,1.24,1.17,1.12,1.07,1.03,1][e]
 const p=1800000/tt*pct
 return 'TT 참고 '+show(sec(p*.97))+'–'+show(sec(p*1.04))+' /km'
}
export function tier(p){
 const initial=p.tt&&p.days===0?1:level(p.freq,p.mins,p.longest,p.days)
 const rank=p.rpe_only?Math.min(initial,0):initial
 return {rank,l:Math.min(rank,p.c_ok?4:3)}
}
export const title27=i=>i===18?'W19 · RACE':w(i)+' · '+phase(i)+' · '+rows[i][0]
export function sessions27(i,p,config={},race,entries=[]){
 if(!p||i<0||i>18||config.active===false)return []
 const l=p.preview??tier(p).l,k=Math.max(0,l),start=weekDay(i),novice=l<=0||!p.experienced||p.rpe_only
 const adjust=s=>Math.max(5,5*Math.round(s*(config.volume??100)/500))
 const make=(date,type,title,duration,items,rpe,optional=false)=>({
   category:'RUN',date,title,sessionType:type,target:fmt(duration)+' · '+rpe,
   eventId:'ic27-'+date,sessionId:'ic27-'+date,season:true,optional,duration,
   description:config.cue||'',sections:[{title:title27(i),items}]
 })
 if(i===18){
   const d=race>='2027-05-13'&&race<=end27?race:'2027-05-13'
   return [[12,10],[15,12],[20,15],[25,15],[25,20]][k].map((m,j)=>make(shift(d,j?-1:-3),'ZONE 2',j?'D-1 · 선택 조깅':'D-3 · 가벼운 러닝',adjust(m*60),[race?'개인 출전일 기준':'대회 첫날 기준 · 홈에서 출전일 설정', '편한 조깅 또는 걷기. 피로하면 쉬세요.'],'RPE 2–3',!!j))
 }
 const a=plan(i,k,p.freq),{t,f,ids,r,wu,cd}=a
 return ids.map(j=>{
   const date=shift(start,[0,1,3,4][j])
   const type=['ZONE 2','THRESHOLD','FARTLEK','ZONE 2'][j]
   const cue=(effort,s=999)=>{
     const e=Math.max(3,effort+(config.effort||0))
     const pace=!p.rpe_only&&s>45&&estimate27(entries,type,date,e,j===1||j===2)
     return 'RPE '+e+(pace?' · '+pace.label:p.tt&&!p.rpe_only&&s>45?' · '+ttCue(p.tt,e):'')
   }
   const reference=effort=>{
     const est=estimate27(entries,type,date,Math.max(3,effort+(config.effort||0)))
     return est?['전체 평균 참고 · '+est.label+' ('+est.n+'회) · 구간은 RPE 우선']:[]
   }
   if(l<0)return make(date,'적응','걷기 · 편한 조깅',adjust(600),['걷기 중심으로 최대 '+fmt(adjust(600))+'. 힘들면 중단하고 코치와 시간을 조정하세요.'],'RPE 2–3')
   if(j===0||j===3)return make(date,'ZONE 2',j?'Long Zone 2':'Short Zone 2',adjust(a.sessions[j]),['문장으로 대화할 수 있는 강도로 달리세요. 필요하면 걷기를 섞으세요.'],cue(3))
   const prep='준비 '+wu+'분 · RPE 2–3',finish='정리 '+cd+'분 · RPE 2–3'
   const easy=(wu+cd)*60
   if(j===1){
     const work=t.map(v=>adjust(v*60))
     return make(date,'THRESHOLD',novice||l===1?'역치 준비':'Threshold',easy+sum(work)+120*(t.length-1),
      [...reference(novice?4:light(i)||l===1?5:i<4?6:7),prep,work.map(fmt).join(' → '),'반복 사이 2분 걷기 또는 조깅 · RPE 2',finish,novice?'속도보다 여유 있는 호흡을 우선하세요.':r[10]],
      cue(novice?4:light(i)||l===1?5:i<4?6:7))
   }
   const pairs=f.map(([s,e])=>[adjust(s),e])
   const lines=pairs.map(([s,e])=>fmt(s)+' '+cue(novice?4:light(i)||l===1?5:i<4?6:i===16||s>90?7:8,s)+' → '+fmt(e)+' 회복')
   return make(date,'FARTLEK',r[5],easy+sum(pairs.map(sum)),
     [...reference(novice?4:light(i)||l===1?5:i<4?6:7),prep,'회복은 '+(novice?'걷기':'이지 조깅')+' · RPE 2–3',...(new Set(lines).size===1?[lines[0]+' × '+pairs.length+'회']:lines.map((x,n)=>(n+1)+'. '+x)),finish,novice?'대화할 수 있는 강도로 변속하세요.':r[10]],'구간별 강도')
 })
}
export const memberAt=(data,d)=>data.season27?.filter(p=>p.effective<=d).at(-1)
export function assigned27(data,other){
 if(!data.season27?.length)return other
 const added=(data.weeks27||[]).flatMap((rule,i)=>sessions27(i,memberAt(data,rule.monday),rule,data.race27,data.entries))
 return [...other.filter(x=>x.date<data.season27[0].effective||x.date>end27),...added].sort((a,b)=>a.date.localeCompare(b.date))
}
