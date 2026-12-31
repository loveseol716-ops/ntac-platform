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
assert.equal(tier(member).l,3)
assert.equal(tier({...member,mins:300,longest:95}).l,3)
assert.equal(tier({...member,mins:300,longest:95,c_ok:true}).l,4)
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
const estimate=(items,type='ZONE 2',work=false)=>estimate27(items,type,'2027-02-01',3,work)
assert.equal(estimate([]),null)
assert.equal(estimate([sample]).avg,360)
assert.ok(estimate([{...sample,rpe:6}]).avg>360)
assert.ok(estimate([{...sample,rpe:2}]).avg<360)
assert.equal(estimate([sample],'FARTLEK'),null)
assert.equal(estimate([{...sample,day:'2027-02-01'},{...sample,rpe:null},{...sample,meters:1}]),null)
assert.equal(estimate([{...sample,session27:'FARTLEK'}],'FARTLEK',true),null)
assert.equal(estimate([{...sample,session27:'FARTLEK',work_pace27:280}],'FARTLEK',true).avg,280)
for(const [n,label] of [[1,'임시'],[4,'추천'],[8,'최근 기록 기반']]){
 const history=Array.from({length:n},(_,i)=>({...sample,day:shift(sample.day,i)}))
 assert.ok(estimate(history).label.startsWith(label))
}
const next=sessions27(1,{...member,tt:null},{},null,[sample])
assert.match(next[0].target,/임시/)
assert.doesNotMatch(next[1].target,/km/)

import {ttMeters} from '../web/src/season27.mjs'
assert.equal(ttMeters('5:00'),6000)
for(const p of ['5:60','13','0:00','2:18','15:01'])assert.equal(ttMeters(p),null)
const quick={freq:2,tt:6000,days:0,mins:0,longest:0}
assert.equal(tier(quick).l,1)
assert.match(sessions27(0,quick)[0].target,/TT 참고/)
assert.match(sessions27(1,quick,{},null,[sample])[0].target,/임시/)
assert.equal(sessions27(0,quick,{active:false}).length,0)

const opening=assigned27({today:'2026-12-31',seasonEligible:true,tt27:255,weeks27:[{monday:weekDay(0),active:true},{monday:weekDay(1),active:false}]},[])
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

const matrix=[['5:35–5:55','5:05–5:25','5:05–5:25'],['4:40–4:50','4:30–4:40','4:20–4:30']]
for (const [j,session] of opening.entries()){
 for(const shift of [-1,0,1]){
  const x=sessions27(0,{...member,tt:Math.round(1800000/255)},{intensity:{[session.date]:shift}})[j]
  assert.equal(x.sections[1].rows[0].band.pace,matrix[j===0||j===3?0:1][shift+1])
  assert.deepEqual(x.sections[1].rows[0].band,x.trainer.steps[1].band)
  assert.equal(x.trainer.steps[0].band.speed,'10.1–10.7')
  assert.equal(x.trainer.steps.at(-1).band.pace,'5:35–5:55')
  assert.ok(x.keyPoint)
 }
}
