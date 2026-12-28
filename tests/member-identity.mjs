import assert from 'node:assert/strict';
import { needsMemberName, normalizeMemberName } from '../web/src/management/memberIdentity.js';
import { deleteMemberHandler } from '../supabase/functions/ntac-admin-delete-member/handler.js';
for (const value of [undefined,null,'',' ','이름 없음',' 이름  없음 ','회원','UNKNOWN','123','A','a'.repeat(81)]) assert(needsMemberName(value),String(value));
for (const value of ['설재현','윤 다원','John Smith','李小龍']) assert(!needsMemberName(value),value);
assert.equal(normalizeMemberName('  설   재현  '),'설 재현');
const actorId='10000000-0000-4000-8000-000000000001',targetId='10000000-0000-4000-8000-000000000002';
let role='member',deleted=false,invalid=false,eraseFailure=false,shared=false,malformed=false,calls=[];
const handler=deleteMemberHandler((url,key,opts)=>{
 assert.equal(key,'public');assert.equal(opts.global.headers.Authorization,'Bearer verified');
 return {auth:{getUser:async()=>invalid?{error:Error('invalid')}:{data:{user:{id:actorId}}}},
 from:()=>({select:()=>({eq:()=>({single:async()=>({data:{role,deleted_at:deleted?'2026-12-28':null}})})})}),
 rpc:async(name,args)=>{assert.equal(name,'ntac_erase_member_data');assert.equal(args.target_id,targetId);assert.equal(args.confirm_email,'member@example.invalid');assert.equal(args.review_confirmed,true);calls.push('atomic-erasure');return eraseFailure?{error:Error('constraint blocked')}:{data:malformed?{}:{data_erased:true,shared_auth:shared}};}};
},key=>({SUPABASE_URL:'https://test.invalid',SUPABASE_ANON_KEY:'public'})[key]);
const body={target_id:targetId,confirm_email:'member@example.invalid',review_confirmed:true};
const req=(value=body)=>new Request('https://test.invalid',{method:'POST',headers:{Authorization:'Bearer verified','Content-Type':'application/json'},body:JSON.stringify(value)});
assert.equal((await handler(new Request('https://test.invalid',{method:'POST'}))).status,401);
for(const r of ['member','coach']) {role=r;assert.equal((await handler(req())).status,403);}
role='admin';deleted=true;assert.equal((await handler(req())).status,403);deleted=false;
invalid=true;assert.equal((await handler(req())).status,401);invalid=false;
for(const value of [null,{}, {...body,target_id:'bad'}, {...body,confirm_email:''},{...body,review_confirmed:false}]) assert.equal((await handler(req(value))).status,400);
assert.equal((await handler(req({...body,target_id:actorId}))).status,403);assert.deepEqual(calls,[]);
eraseFailure=true;assert.equal((await handler(req())).status,400);eraseFailure=false;
malformed=true;assert.equal((await handler(req())).status,502);malformed=false;
for(const r of ['owner','admin'])for(const isShared of [true,false]) {role=r;shared=isShared;calls=[];const result=await handler(req());assert.equal(result.status,200);assert.deepEqual(await result.json(),{success:true,data_erased:true,shared_account_retained:isShared});assert.deepEqual(calls,['atomic-erasure']);}
assert.equal((await handler(new Request('https://test.invalid',{method:'OPTIONS'}))).status,204);
console.log('PASS: names, verified admin/member boundaries, explicit retention review, atomic erasure errors and shared-account result; no service credential or separate Auth mutation');
