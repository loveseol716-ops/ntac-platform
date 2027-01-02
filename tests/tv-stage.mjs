import { strict as assert } from "node:assert";
import { tvStage, tvView } from "../web/src/groups/tvStage.js";

const start = "2027-01-04T10:00:00+09:00";
const epoch = Date.parse(start);
for (const [type,at,expected] of [
 ["gentle_strength",[10,27,40],["default/scale","default/scale","profile/scale","profile/scale"]],
 ["bomb_strength",[10,27,40],["default/scale","default/scale","profile/scale","profile/scale"]],
 ["gentle_sweat",[10,28.5,39],["default/default","default/default","scale/default","scale/default"]],
 ["bomb_sweat",[10,23,36],["profile/default","profile/default","scale/default","scale/default"]]
]) {
 const plan = {type,at};
 const phases = ["WARM-UP","A","B","C"];
 for (let second=0;second<3000;second++) {
   const phase=tvStage(plan,start,epoch+second*1000);
   const i=at.filter(t=>second>=60*t).length;
   assert.equal(phase,phases[i]);
   assert.equal([false,true].map(heart=>tvView(plan,phase,heart,type==="gentle_sweat"&&!heart)).join("/"),expected[i]);
 }
 for (const pin of phases.slice(1)) assert.equal(tvStage({...plan,pin},start,epoch),pin);
 assert.equal(tvStage({...plan,anchor:new Date(epoch+120000).toISOString()},start,epoch+600000),"WARM-UP");
}
assert.equal(tvView(null,null,false,false),"default");
console.log("W01 timeline passed: 4 classes × 2 screens × 3000 seconds");

assert.equal(tvView({type:"gentle_sweat"},"A",false,false),"profile");
