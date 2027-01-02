import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {projectAdminData,seasonAdminHandler} from '../supabase/functions/ntac-season27-admin/handler.mjs'
import {assigned27,ttMeters} from '../web/src/season27.mjs'
for(const file of ['season27.mjs','runMetrics.mjs'])assert.equal(
  readFileSync(new URL('../supabase/functions/ntac-season27-admin/'+file,import.meta.url),'utf8'),
  readFileSync(new URL('../web/src/'+file,import.meta.url),'utf8'),
  'Update the deployed assignment model when the member model changes: '+file
)
const uid='00000000-0000-0000-0000-000000000001',monday='2027-01-04'
const week={monday,active:true,volume:100,effort:0}
const initial={effective:monday,freq:3,days:0,mins:0,longest:0,experienced:true,rpe_only:false,tt:ttMeters('4:15'),selected_level:2}
const person={uid,name:'테스트',role:'member',status:'approved',shared:false,initial,latest:initial,tt27:null}
const entries=[{day:'2026-12-20',session27:'THRESHOLD',meters:5000,seconds:1800,rpe:7,work_pace27:280,source27:'manual',id:'private-id'}]
const raw={person,season27:[initial],rule:week,entries,results27:[]}
const projected=projectAdminData(raw,monday)
const member=assigned27({season27:[initial],weeks27:[week],entries,results27:[]},[])
assert.equal(projected.person.initial.selected,'Lv.3 중급')
assert.equal(projected.person.initial.recommended,'Lv.4 B 상급')
assert.deepEqual(projected.sessions.map(s=>[s.date,s.target,s.sections]),member.map(s=>[s.date,s.target,s.sections.map(({title,items})=>({title,items}))]))
// Moving the detail UI must not change the weekly prescription across levels/frequencies.
for (const freq of [2,3,4]) for (const selected_level of [0,1,2,3,4]) {
  const settings={...initial,freq,selected_level}
  const input={...raw,person:{...person,initial:settings,latest:settings},season27:[settings]}
  const adminPlan=projectAdminData(input,monday)
  const memberPlan=assigned27({season27:[settings],weeks27:[week],entries,results27:[]},[])
  assert.deepEqual(adminPlan.sessions.map(s=>[s.date,s.target,s.sections]),memberPlan.map(s=>[s.date,s.target,s.sections.map(({title,items})=>({title,items}))]))
  assert.equal(adminPlan.sessions.filter(s=>!s.optional).length,freq)
  assert.equal(new Set(adminPlan.sessions.map(s=>s.date)).size,adminPlan.sessions.length)
}
const needsReview={...initial,setup_review_required:true,setup_method:null,setup_confirmed_at:null}
const review=projectAdminData({...raw,person:{...person,initial:needsReview,latest:needsReview},season27:[needsReview]},monday)
assert.equal(review.person.latest.setupReviewRequired,true)
assert.deepEqual(review.sessions.map(s=>[s.date,s.target]),projected.sessions.map(s=>[s.date,s.target]))
const confirmed={...initial,setup_review_required:false,setup_method:'tt',setup_confirmed_at:'2027-01-02T10:00:00Z',setup_review_original:needsReview}
const after=projectAdminData({...raw,person:{...person,initial:confirmed,latest:confirmed},season27:[confirmed]},monday)
assert.equal(after.person.latest.setupReviewRequired,false)
assert.equal(after.person.latest.setupMethod,'tt')
assert.equal(after.person.initial.setupConfirmedAt,null)
assert.ok(!JSON.stringify(after).includes('setup_review_original'))
assert.ok(!JSON.stringify(projected).includes('private-id'))
assert.ok(!('entries' in projected)&&!('results27' in projected))
assert.equal(projectAdminData({...raw,rule:null},monday).sessions.length,0)
assert.equal(projectAdminData({person:{...person,status:'pending'},weeks:[]},monday).sessions.length,0)
assert.equal(projectAdminData({roster:[person],today:'2027-01-02',weeks:[week]},monday).roster[0].latest.applied,'Lv.3 중급')
let calls=0,actor='fake-owner'
const handler=seasonAdminHandler((_url,key)=>key==='SUPABASE_ANON_KEY'?{
  auth:{getUser:async token=>token==='verified'?{data:{user:{id:actor}}}:{error:true}}
}:{rpc:async(_name,args)=>{
  calls++
  assert.equal(args.actor_id,actor)
  return actor==='fake-owner'?{data:raw}:{error:{code:'42501'}}
}},key=>key)
const request=(token,body)=>new Request('https://example.test',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)})
assert.equal((await handler(request('invalid',{uid,monday}))).status,401)
assert.equal(calls,0)
let response=await handler(request('verified',{uid,monday,actor_id:'spoof'}))
assert.equal(response.status,200)
assert.equal((await response.json()).sessions.length,member.length)
actor='fake-member'
assert.equal((await handler(request('verified',{uid,monday,actor_id:'fake-owner'}))).status,403)
console.log('Owner-only, privacy projection and member assignment parity checks passed')
