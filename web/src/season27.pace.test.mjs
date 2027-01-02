import {test} from 'node:test'
import assert from 'node:assert/strict'
import {estimate27,zone2Correction27,sessions27,ttMeters} from './season27.mjs'
const date='2027-02-08',tt=255
const p={freq:4,preview:3,experienced:true,tt:ttMeters('4:15')}
const days=['2027-01-05','2027-01-12','2027-01-19']
const sample=(type,pace,day,rpe=6,extra={})=>({session27:type,day,rpe,low27:6,high27:6,seconds:1800,meters:6000,source27:'watch',work_pace27:pace,...extra})
const history=(type,pace,rpe=6,extra={})=>days.map(day=>sample(type,pace,day,rpe,extra))
const th=history('THRESHOLD',225)
const fa=history('FARTLEK',200)
const planned=history('THRESHOLD',225,9,{source27:'plan'})
const main=(entries,type,profile=p,config={})=>sessions27(5,profile,config,null,entries).find(s=>s.sessionType===type)?.trainer.steps.find(s=>s.section==='Main'&&s.phase!=='Recovery')
const pace=(entries,type,profile=p,config={})=>main(entries,type,profile,config)?.pace
test('requires three distinct measured training days of the same type',()=>{
 assert.equal(estimate27(th.slice(0,2),'THRESHOLD',date,6),null)
 assert.equal(estimate27([th[0],th[0],th[1]],'THRESHOLD',date,6),null)
 assert.equal(estimate27([th[0],th[1],fa[2]],'THRESHOLD',date,6),null)
 assert.equal(estimate27(th,'THRESHOLD',date,6).n,3)
})
test('excludes duplicates of the same scheduled session and future or planned work',()=>{
 assert.equal(estimate27(th.map(e=>({...e,scheduled27:days[0]})),'THRESHOLD',date,6),null)
 assert.equal(estimate27([...th.slice(0,2),{...th[2],day:date}],'THRESHOLD',date,6),null)
 assert.equal(estimate27(planned,'THRESHOLD',date,6),null)
})
test('one or two measured sessions do not change any prescribed pace',()=>{
 for(const type of ['THRESHOLD','FARTLEK','ZONE 2']){
  assert.equal(pace(th.slice(0,1),type),pace([],type))
  assert.equal(pace(th.slice(0,2),type),pace([],type))
 }
})
test('Threshold and Fartlek calibrate separately',()=>{
 assert.ok(pace(th,'THRESHOLD')<pace([],'THRESHOLD'))
 assert.equal(pace(th,'FARTLEK'),pace([],'FARTLEK'))
 assert.ok(pace(fa,'FARTLEK')<pace([],'FARTLEK'))
 assert.equal(pace(fa,'THRESHOLD'),pace([],'THRESHOLD'))
})
test('Zone 2 ignores easy history, planned work and a single quality type',()=>{
 const easy=history('ZONE 2',200,10)
 for(const entries of [easy,th,fa,[...th,...fa.slice(0,2)],[...planned,...fa]]){
  assert.equal(zone2Correction27(entries,tt,date),0)
  assert.equal(pace(entries,'ZONE 2'),pace([],'ZONE 2'))
 }
})
test('Zone 2 shifts only indirectly when both measured signals agree, bounded by 2%',()=>{
 const both=[...th,...fa]
 assert.ok(zone2Correction27(both,tt,date)<0)
 assert.ok(zone2Correction27(both,tt,date)>=-.02)
 assert.ok(pace(both,'ZONE 2')<pace([],'ZONE 2'))
 assert.equal(main(both,'ZONE 2').source,'TT 간접 보정')
 assert.equal(main(both,'ZONE 2').effort,main([],'ZONE 2').effort)
 const slower=[...history('THRESHOLD',310),...history('FARTLEK',290)]
 assert.ok(zone2Correction27(slower,tt,date)>0)
 assert.ok(zone2Correction27(slower,tt,date)<=.02)
 assert.ok(pace(slower,'ZONE 2')>pace([],'ZONE 2'))
 const conflicting=[...th,...history('FARTLEK',290)]
 assert.equal(zone2Correction27(conflicting,tt,date),0)
 assert.equal(pace(conflicting,'ZONE 2'),pace([],'ZONE 2'))
})
test('RPE feedback also requires three distinct days with repeated directional signal',()=>{
 assert.equal(pace(planned.slice(0,2),'THRESHOLD'),pace([],'THRESHOLD'))
 assert.equal(pace([planned[0],planned[0],planned[1]],'THRESHOLD'),pace([],'THRESHOLD'))
 assert.ok(pace(planned,'THRESHOLD')>pace([],'THRESHOLD'))
 const outlier=[planned[0],{...planned[1],rpe:6},{...planned[2],rpe:6}]
 assert.equal(pace(outlier,'THRESHOLD'),pace([],'THRESHOLD'))
 const opposed=[{...planned[0],rpe:7},{...planned[1],rpe:7},{...planned[2],rpe:1}]
 assert.ok(pace(opposed,'THRESHOLD')>=pace([],'THRESHOLD'))

 assert.equal(pace(planned,'FARTLEK'),pace([],'FARTLEK'))
 assert.equal(pace(planned,'ZONE 2'),pace([],'ZONE 2'))
})
test('single very high recent RPE cannot trigger automatic next-week reduction',()=>{
 const over=sample('THRESHOLD',225,'2027-02-02',10,{source27:'plan'})
 for(const type of ['THRESHOLD','FARTLEK','ZONE 2'])assert.equal(pace([over],type),pace([],type))
})
test('time-only athlete waits for three records before provisional pace; Zone 2 remains RPE-led',()=>{
 const noTT={...p,tt:null}
 assert.equal(pace(planned.slice(0,2),'THRESHOLD',noTT),null)
 assert.ok(pace(planned,'THRESHOLD',noTT)>0)
 assert.equal(pace([...th,...fa],'ZONE 2',noTT),null)
})
test('all 19 weeks and profile levels/frequencies generate without regression',()=>{
 for(let i=0;i<19;i++)for(let preview=0;preview<5;preview++)for(const freq of [2,3,4]){
  const rows=sessions27(i,{...p,preview,freq},{},null,[...th,...fa])
  assert.equal(rows.length,i===18?2:freq)
  for(const r of rows)assert.ok(r.duration>0&&r.trainer.steps.every(s=>s.time>0))
 }
})
