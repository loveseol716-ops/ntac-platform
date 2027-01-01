import test from "node:test";
import assert from "node:assert/strict";
import { normalizeRunningSummary as normalize, importKey, possibleCrossProviderDuplicate as duplicate } from "./running-summary.mjs";
const base = {provider:"apple_health",providerActivityId:"test-01",kind:"outdoor_run",startedAt:"2026-12-28T10:00:00+09:00",durationSeconds:1500,distanceMeters:5000,meanHeartRate:150};
test("all three providers produce the same canonical units",()=>{for(const provider of ["apple_health","garmin","zepp"]){const x=normalize({...base,provider});assert.equal(x.paceSecondsPerKm,300);assert.equal(x.startedAt,"2026-12-28T01:00:00.000Z");}});
test("treadmill and missing quantities are preserved",()=>{let x=normalize({...base,kind:"treadmill_run",distanceMeters:null,meanHeartRate:undefined});assert.equal(x.kind,"treadmill_run");assert.equal(x.paceSecondsPerKm,null);assert.equal(x.meanHeartRate,null);});
test("unsupported activities and invalid measurements fail closed",()=>{for(const patch of [{kind:"cycling"},{durationSeconds:0},{distanceMeters:-1},{meanHeartRate:NaN},{provider:"unknown"},{startedAt:"2026-12-28T10:00:00"},{providerActivityId:""}])assert.throws(()=>normalize({...base,...patch}),TypeError);});
test("raw payload, GPS, identity and secrets are not persisted in summary",()=>{const x=normalize({...base,route:[1,2],token:"synthetic",memberId:"untrusted"});assert.equal(x.route,undefined);assert.equal(x.token,undefined);assert.equal(x.memberId,undefined);assert.ok(Object.isFrozen(x));});
test("idempotency is scoped by provider, linked account, member and workout",()=>{const a=normalize(base);assert.equal(importKey("m1","acct1",a),importKey("m1","acct1",a));assert.notEqual(importKey("m1","acct1",a),importKey("m2","acct1",a));assert.notEqual(importKey("m1","acct1",a),importKey("m1","acct2",a));assert.notEqual(importKey("m1","acct1",a),importKey("m1","acct1",normalize({...base,provider:"zepp"})));});
test("possible duplicate only flags cross-provider matching runs",()=>{const a=normalize(base),b=normalize({...base,provider:"garmin",distanceMeters:5100});assert.equal(duplicate(a,b),true);assert.equal(duplicate(a,a),false);assert.equal(duplicate(a,normalize({...base,provider:"zepp",distanceMeters:8000})),false);assert.equal(duplicate(a,normalize({...base,provider:"zepp",distanceMeters:null})),false);});

import {fetchZeppFit} from './zepp-fit.mjs';
const grant = {active:true, fitRead:true, importConsent:true, accessToken:'synthetic'};
const link = 'https://api-open.zepp.com/api/activity/file?id=5&token=test%2Btoken';
test('Zepp rejects missing grants and untrusted URLs before sending anything', async()=>{
  let calls = 0;
  const spy = () => { calls++; };
  for (const key of ['active','fitRead','importConsent']) await assert.rejects(fetchZeppFit(link,{...grant,[key]:false},spy));
  for (const url of [link.replace('.com','.com.invalid'),link.replace('https','http'),link+'&id=6']) await assert.rejects(fetchZeppFit(url,grant,spy));
  assert.equal(calls,0);
});
test('Zepp passes original URL and bearer to a nonredirecting GET',async()=>{
  const bytes=Buffer.alloc(16); bytes[0]=14; bytes.write('.FIT',8);
  const result=await fetchZeppFit(link,grant,async(url,opts)=>{
    assert.equal(url,link); assert.equal(opts.redirect,'error'); assert.equal(opts.headers.Authorization,'Bearer synthetic');
    return new Response(bytes,{headers:{'content-type':'application/octet-stream'}});
  });
  assert.deepEqual(result,bytes);
});
test('Zepp rejects failed, oversized and malformed responses without logging secrets',async()=>{
  for (const reply of [()=>{throw Error(link)},()=>new Response(null,{status:401}),()=>new Response('bad',{headers:{'content-type':'application/octet-stream'}}),()=>new Response(null,{headers:{'content-length':'99999999','content-type':'application/octet-stream'}})])
    await assert.rejects(fetchZeppFit(link,grant,reply),{message:'Zepp FIT download failed'});
});

import {parseZeppRuns} from './zepp-fit.mjs';
const ping = {userId:'test',summaryId:'5-file',fileType:'FIT',activityType:'TREADMILL',callbackURL:link};
const batch = (...activityFiles)=>JSON.stringify([JSON.stringify({activityFiles})]);
test('Zepp deduplicates per account, drops cycling and ignores extra fields',()=>{
  const jobs=parseZeppRuns(batch(ping,{...ping,deviceName:'private'},{...ping,userId:'other'},{...ping,userId:'bike',activityType:'CYCLING'}));
  assert.equal(jobs.length,2); assert.ok(!('deviceName' in jobs[0]));
  assert.equal(jobs[0].key,parseZeppRuns(batch(ping))[0].key);
});
test('Zepp rejects mismatched activity IDs and malformed envelopes',()=>{
  for(const body of [batch({...ping,summaryId:'6-file'}),JSON.stringify([ping]),'not JSON'])
    assert.throws(()=>parseZeppRuns(body),{message:'Invalid Zepp notification'});
});
