import {strict as assert} from 'node:assert'
import {period,shift,score,total,pace} from '../web/src/runMetrics.mjs'
const today='2027-01-01',week='2026-12-28'
assert.equal(shift(week,6),'2027-01-03')
assert.equal(period(today,week,'주').end,'2027-01-03')
assert.equal(period(today,week,'월',-1).start,'2026-12-01')
assert.equal(period(today,week,'년',-1).end,'2026-12-31')
assert.equal(period('2028-02-29',week,'월').chunks.at(-1)[1],'2028-02-29')
const t=total([{day:week,meters:1000,seconds:240},{day:today,meters:4000,seconds:1260},{day:'2027-01-04',meters:1000,seconds:400}],week,shift(week,6))
assert.equal(pace(t),'5:00')
assert.equal(score(t,{runs:4,meters:5000}),50)
assert.equal(score(t,{runs:1}),100)
assert.equal(score(t,{meters:10000}),50)
assert.equal(score(t,{}),null)
assert.equal(pace({meters:0}),'—')
console.log('11 running metrics checks passed')
import {tier,sessions27,assigned27,weekDay} from '../web/src/season27.mjs'
const member={effective:weekDay(0),mins:160,longest:55,days:16,experienced:true,tt:6000,freq:4}
import '../web/src/season27-tier.test.mjs'
assert.equal(tier(member).l,2)
assert.equal(tier({...member,mins:300,longest:95,c_ok:true}).l,2)
assert.equal(tier({...member,tt:null}).l,3)
assert.equal(tier({...member,tt:null,mins:300,longest:95}).l,3)
assert.equal(tier({...member,tt:null,mins:300,longest:95,c_ok:true}).l,4)
for(let i=0;i<18;i++)for(let preview=0;preview<5;preview++)for(const freq of [2,3,4]){
 const list=sessions27(i,{...member,preview,freq})
 assert.equal(list.length,freq)
 assert.equal(new Set(list.map(x=>x.date)).size,freq)
 assert.ok(list.every(x=>x.duration>0&&x.date>=weekDay(i)&&x.date<weekDay(i+1)))
 assert.doesNotMatch(JSON.stringify(list),/undefined|NaN/)
 if(i===14&&freq===4)assert.equal(list.reduce((a,x)=>a+x.duration,0),[105,140.5,176,224,289][preview]*60)
}
const race=sessions27(18,member,{},'2027-05-16')
assert.deepEqual(race.map(x=>x.date),['2027-05-13','2027-05-15'])
assert.equal(assigned27({weeks27:[{monday:weekDay(0),active:false}],season27:[member]},[]).length,0)
console.log('Season checks passed')

import {estimate27} from '../web/src/season27.mjs'
const sample={day:'2027-01-04',session27:'ZONE 2',seconds:1800,meters:5000,rpe:3}
const measured={...sample,session27:'THRESHOLD',work_pace27:360,rpe:6}
const estimate=(items,type='THRESHOLD')=>estimate27(items,type,'2027-02-01',6)
assert.equal(estimate([]),null)
assert.equal(estimate([sample],'ZONE 2'),null)
const threeRuns=entry=>[0,1,2].map(i=>({...entry,day:shift(entry.day,i)}))
assert.equal(estimate([measured]),null)
assert.equal(estimate(threeRuns(measured).slice(0,2)),null)
assert.equal(estimate(threeRuns(measured)).avg,360)
assert.ok(estimate(threeRuns({...measured,rpe:9})).avg>360)
assert.ok(estimate(threeRuns({...measured,rpe:4})).avg<360)
assert.equal(estimate([measured],'FARTLEK'),null)
assert.equal(estimate([{...measured,day:'2027-02-01'},{...measured,rpe:null},{...measured,work_pace27:null}]),null)
assert.equal(estimate([{...sample,session27:'FARTLEK'}],'FARTLEK'),null)
assert.equal(estimate(threeRuns({...measured,session27:'FARTLEK',work_pace27:280}),'FARTLEK').avg,280)
for(const [n,label] of [[3,'추천'],[4,'추천'],[8,'최근 기록 기반']]){
 const history=Array.from({length:n},(_,i)=>({...measured,day:shift(sample.day,i)}))
 assert.ok(estimate(history).label.startsWith(label))
}
const next=sessions27(1,{...member,tt:null},{},null,[sample])
assert.doesNotMatch(next[0].target,/km/)
assert.doesNotMatch(next[1].target,/km/)

import {ttMeters} from '../web/src/season27.mjs'
assert.equal(ttMeters('5:00'),6000)
for(const p of ['5:60','13','0:00','2:18','15:01'])assert.equal(ttMeters(p),null)
const quick={freq:2,tt:6000,days:0,mins:0,longest:0}
assert.equal(tier(quick).l,2)
assert.match(sessions27(0,quick)[0].target,/TT 참고/)
assert.match(sessions27(1,quick,{},null,[sample])[0].target,/TT 참고/)
assert.equal(sessions27(0,quick,{active:false}).length,0)

// An approved runner has a saved season profile; eligibility alone does not assign sessions.
const opening=assigned27({today:'2026-12-31',seasonEligible:true,season27:[{...member,tt:null,freq:4}],tt27:255,weeks27:[{monday:weekDay(0),active:true},{monday:weekDay(1),active:false}]},[])
assert.equal(opening.length,4)
assert.equal(opening[0].trainer.base,255)
assert.equal(opening[1].trainer.steps.length,7)
assert.equal(opening[2].trainer.steps.length,14)
for(let i=0;i<19;i++)for(let preview=-1;preview<=4;preview++)for(const freq of [2,3,4]){
 for(const workout of sessions27(i,{...member,preview,freq})){
   assert.deepEqual(workout.sections.map(x=>x.title),['Warm-Up','Main','Cool Down'])
   assert.ok(workout.trainer.steps.every(x=>x.time>0&&x.effort>=2&&x.effort<=8))
   assert.equal(workout.duration,workout.trainer.steps.reduce((a,x)=>a+x.time,0))
 }
}
const low=sessions27(0,member,{intensity:{'2027-01-05':-1}})[1]
const high=sessions27(0,member,{intensity:{'2027-01-05':1}})[1]
assert.ok(low.trainer.steps[1].pace>high.trainer.steps[1].pace)
assert.ok(low.trainer.steps[1].effort<high.trainer.steps[1].effort)
assert.equal(sessions27(0,{...member,rpe_only:true,tt:null})[0].trainer.steps[1].pace,null)

const matrix=[['5:35–5:55','5:05–5:25','5:05–5:25'],['4:30–4:40','4:20–4:30','4:10–4:20'],['4:10–4:20','4:00–4:10','3:50–4:00']]
for (const [j,session] of opening.entries()){
 for(const shift of [-1,0,1]){
  const x=sessions27(0,{...member,tt:Math.round(1800000/255)},{intensity:{[session.date]:shift}})[j]
  assert.equal(x.sections[1].rows[0].band.pace,matrix[j===3?0:j][shift+1])
  assert.deepEqual(x.sections[1].rows[0].band,x.trainer.steps[1].band)
  assert.equal(x.trainer.steps[0].band.speed,'10.1–10.7')
  assert.equal(x.trainer.steps.at(-1).band.pace,'5:35–5:55')
  assert.ok(x.keyPoint)
 }
}

import {workFactor} from '../web/src/season27.mjs'
assert.equal(workFactor('THRESHOLD',300,120),1.04)
for(const [s,r] of [[20,.90],[30,.92],[45,.94],[60,.96],[90,.98],[120,1],[180,1.02]])assert.equal(workFactor('FARTLEK',s,s*2),r)
assert.deepEqual([120,90,60,30].map(r=>Math.round(workFactor('FARTLEK',60,r)*100)),[96,98,100,102])
assert.deepEqual(opening[1].trainer.steps.map(x=>x.time),[600,300,120,300,120,300,300])
assert.equal(opening[1].sections[1].label,'3 Rounds')
assert.equal(opening[2].trainer.targetRpeMax,7)
assert.equal(opening[2].trainer.steps.at(-2).phase,'Recovery')
assert.equal(opening[1].trainer.steps.at(-2).phase,'Threshold')
const results=[{id:'a',program_id:'ic27-2027-01-05',program_name:'Threshold',actual_rpe:9,target_rpe_min:6,target_rpe_max:6}]
assert.equal(sessions27(1,member,{results})[1].trainer.steps[1].pace,sessions27(1,member)[1].trainer.steps[1].pace)
const repeated=[5,12,19].map(day=>({...results[0],id:String(day),program_id:'ic27-2027-01-'+String(day).padStart(2,'0')}))
assert.ok(sessions27(4,member,{results:repeated})[1].trainer.steps[1].pace>sessions27(4,member)[1].trainer.steps[1].pace)
for(let i=0;i<19;i++)for(let preview=-1;preview<=4;preview++)for(const freq of [2,3,4]){
 for(const x of sessions27(i,{...member,preview,freq})){
  const main=x.sections[1],steps=x.trainer.steps.filter(y=>y.section==='Main')
  if(main.rounds.length&&!main.compact)assert.deepEqual(main.rounds.flatMap(y=>y.rows.map(z=>z.time)),steps.map(z=>z.time))
  const final=steps.filter(y=>y.phase!=='Recovery').at(-1)
  assert.equal(final.effort,x.trainer.targetRpeMin)
  assert.equal(final.top,x.trainer.targetRpeMax)
 }
}

import {completion27} from '../web/src/season27.mjs'
for(let i=0;i<19;i++)for(const x of sessions27(i,member)){
 const row=completion27(x,6)
 assert.ok(row.meters>0&&row.seconds===x.duration)
 if(x.trainer.steps.every(s=>s.pace))assert.equal(row.meters,Math.round(x.trainer.steps.reduce((d,s)=>d+1000*s.time/s.pace,0)))
}
const baseRunner={...member,tt:null,preview:3,freq:4,experienced:true}
const firstRun=sessions27(0,baseRunner)[1]
assert.equal(sessions27(1,baseRunner,{},null,[completion27(firstRun,8)])[1].trainer.steps[1].pace,null)
const nextRun=rpe=>sessions27(4,baseRunner,{},null,[0,1,2].map(i=>completion27(sessions27(i,baseRunner)[1],rpe)))[1].trainer.steps[1].pace
assert.ok(nextRun(8)>nextRun(6)&&nextRun(6)>nextRun(4))
assert.equal(estimate([{...measured,source27:'plan'}]),null)

const resetAccount = {
  today:'2026-12-31', seasonEligible:true, consent:false, tt27:null,
  entries:null, season27:null, race27:null,
  weeks27:[{monday:weekDay(0),active:true,volume:100,effort:0}]
}
const preview = assigned27(resetAccount,[])
assert.deepEqual(preview,[]) // Reset/unapproved accounts must not receive an invented plan.
assert.deepEqual(preview,assigned27({...resetAccount,entries:[]},[]))
for(let i=0;i<19;i++){
  const runner={...member,tt:null}
  assert.deepEqual(sessions27(i,runner,{},null,null),sessions27(i,runner,{},null,[]))
}

// Weekly selection must not depend on a session performed in the same week.
const autoRunner={...member,tt:7059}
const choose=(i,freq,entries,config={})=>sessions27(i,{...autoRunner,freq},config,null,entries)
const kinds=xs=>xs.map(x=>x.sessionType)
const th=(day,rpe=6)=>({day,session27:'THRESHOLD',rpe,high27:6})
const fk=day=>({day,session27:'FARTLEK',rpe:7,high27:7})
const twice=[th('2027-01-05'),th('2027-01-12')]
assert.deepEqual(kinds(choose(0,2,[])),['THRESHOLD','ZONE 2'])
assert.deepEqual(kinds(choose(2,2,twice)),['ZONE 2','FARTLEK'])
assert.deepEqual(kinds(choose(2,3,twice)),['ZONE 2','FARTLEK','ZONE 2'])
assert.deepEqual(kinds(choose(5,3,[fk('2027-01-21'),fk('2027-02-04')])),['ZONE 2','THRESHOLD','ZONE 2'])
assert.deepEqual(kinds(choose(2,2,[...twice,th('2027-01-19')])),['THRESHOLD','ZONE 2'])
assert.deepEqual(kinds(choose(2,2,[th('2027-01-05'),th('2027-01-19',9)])),['THRESHOLD','ZONE 2'])
assert.deepEqual(kinds(choose(2,2,[th('2027-01-12',8)])),['THRESHOLD','ZONE 2'])
const hardWeek=[th('2027-01-05'),th('2027-01-12',8),th('2027-01-14',8),fk('2027-01-06'),fk('2027-01-08'),{...fk('2027-01-15'),rpe:9}]
assert.deepEqual(kinds(choose(2,2,hardWeek)),['ZONE 2','ZONE 2'])
assert.deepEqual(kinds(choose(2,2,[th('2027-01-05',9)])),['THRESHOLD','ZONE 2'])
assert.deepEqual(kinds(choose(2,2,[th('2027-01-12',7),{day:'2027-01-15',session27:'ZONE 2',high27:3,rpe:4}])),['THRESHOLD','ZONE 2'])
const timer={id:'only',program_id:'ic27-2027-01-12',program_name:'Threshold',target_rpe_max:6,actual_rpe:8}
assert.deepEqual(kinds(choose(2,2,[th('2027-01-05'),th('2027-01-14',8)],{results:[timer]})),['ZONE 2','ZONE 2'])
assert.deepEqual(kinds(choose(2,2,[{...th('2027-01-12'),trainer:'only'}],{results:[timer]})),['THRESHOLD','ZONE 2'])
assert.deepEqual(kinds(choose(2,2,[{...th('2027-01-12',9),scheduled27:'2027-01-19'}])),['THRESHOLD','ZONE 2'])
for(const freq of [3,4]){
 const easyWeek=choose(2,freq,hardWeek)
 const normal=choose(2,freq,[])
 assert.deepEqual(kinds(easyWeek),kinds(normal))
 for(const [j,x] of easyWeek.entries())if(x.sessionType!=='ZONE 2'){
  assert.equal(x.trainer.targetRpeMin,normal[j].trainer.targetRpeMin-1)
  assert.equal(x.canPush,false)
 }
}
for(let i=0;i<19;i++)for(const freq of [2,3,4])for(const preview of [-1,0,1,2,3,4]){
 const prev=th(shift(weekDay(i),-4),9)
 const xs=sessions27(i,{...member,preview,freq},{},null,[prev])
 assert.equal(new Set(xs.map(x=>x.date)).size,i===18?2:freq)
 assert.ok(xs.filter(x=>x.sessionType==='ZONE 2').length<=2)
 assert.ok(xs.every(x=>x.duration===x.trainer.steps.reduce((n,y)=>n+y.time,0)))
 if(i===18)assert.ok(xs[1].optional)
}
console.log('Adaptive selection checks passed')

for(let i=0;i<18;i++)for(const preview of [2,3,4])for(const volume of [80,100,110]){
 const p={...autoRunner,preview,freq:2}
 const time=logs=>sessions27(i,p,{volume},null,logs).reduce((s,x)=>s+x.duration,0)
 assert.ok(time([th(shift(weekDay(i),-3),9)])<=time([]))
}


// Zone 2 observations may count toward completion, but never change a future plan.
const z2History=[
 {...sample,day:'2027-01-11',rpe:10,high27:3,source27:'watch'},
 {...sample,day:'2027-01-15',rpe:8,high27:3,source27:'plan'},
 {...sample,day:'2027-01-16',rpe:1,seconds:300,meters:2000,source27:'watch'}
]
const z2Timers=[
 {id:'z2-only',program_id:'ic27-2027-01-15',program_name:'Long Zone 2',actual_rpe:10,target_rpe_min:3,target_rpe_max:3}
]
for(let i=2;i<19;i++)for(const freq of [2,3,4])for(const preview of [-1,0,1,2,3,4])for(const tt of [7059,null]){
 const p={...member,freq,preview,tt}
 const config={results:[...z2Timers]}
 assert.deepEqual(sessions27(i,p,config,null,z2History),sessions27(i,p,{},null,[]))
}
for(const type of ['THRESHOLD','FARTLEK']){
 const d=type==='THRESHOLD'?'2027-01-12':'2027-01-14'
 const hard={day:d,session27:type,rpe:9,low27:6,high27:7,seconds:1800,meters:5000,work_pace27:280}
 const normal=choose(2,4,[])
 const repeatedHard=[hard,{...hard,day:'2027-01-05'},{...hard,day:'2027-01-15'}]
 assert.deepEqual(choose(2,4,[hard]),normal)
 const corrected=choose(2,4,[...repeatedHard,...z2History],{results:z2Timers})
 assert.deepEqual(corrected,choose(2,4,repeatedHard))
 assert.equal(corrected.find(x=>x.sessionType===type).trainer.targetRpeMin,normal.find(x=>x.sessionType===type).trainer.targetRpeMin-1)
 assert.deepEqual(corrected.filter(x=>x.sessionType==='ZONE 2').map(x=>x.trainer.steps),normal.filter(x=>x.sessionType==='ZONE 2').map(x=>x.trainer.steps))
 assert.deepEqual(kinds(choose(2,2,repeatedHard)),['ZONE 2','ZONE 2'])
}
assert.deepEqual(kinds(choose(2,2,[{...sample,day:'2027-01-18',rpe:3}])),['ZONE 2','FARTLEK'])
console.log('Quality-only adaptation checks passed')
