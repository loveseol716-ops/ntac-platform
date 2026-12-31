import assert from 'node:assert/strict'
import {tier,ttMeters,assigned27,memberAt,level} from './season27.mjs'
const start='2027-01-04'
const p={freq:4,experienced:true,tt:ttMeters('4:15'),days:0,mins:0,longest:0,effective:start}
for(const [pace,rank] of [['4:00',4],['4:01',3],['4:15',3],['4:40',3],['4:41',2],['5:30',2],['5:31',1],['6:30',1],['6:31',0]]){
 for(const freq of [2,3,4])for(const days of [0,20]){
  const input={...p,tt:ttMeters(pace),freq,days,mins:days?250:0,longest:days?80:0}
  assert.deepEqual(tier(input),{rank,l:Math.min(rank,3)})
  assert.equal(tier({...input,c_ok:true}).l,rank)
  assert.equal(tier({...input,tt:null}).rank,level(freq,input.mins,input.longest,days))
 }
}
assert.equal(tier({...p,selected_level:1}).l,1)
assert.equal(tier({...p,rpe_only:true,tt:null}).l,-1)
const d={season27:[{...p,tt:null}],tt27:255,weeks27:[{monday:start,active:true,volume:100,effort:0}]}
assert.equal(tier(memberAt(d,start)).l,3)
const sessions=assigned27(d,[])
assert.deepEqual(sessions.map(s=>s.duration/60),[35,34,33,50])
assert.deepEqual(sessions.map(s=>s.sections[1].rows[0].band.pace),['5:05–5:25','4:20–4:30','4:00–4:10','5:05–5:25'])
console.log('TT + survey + week 1 checks passed')
