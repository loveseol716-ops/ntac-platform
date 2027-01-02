import assert from "node:assert/strict";
import {liveCue,setGroups} from "../web/src/groups/tvCue.js";
import {tvStage} from "../web/src/groups/tvStage.js";

const start="2027-01-04T10:00:00+09:00";
function cue(plan,t,stage="C"){
 const now=Date.parse(start)+1000*t;
 assert.equal(tvStage(plan,start,now),stage);
 return liveCue(plan,stage,start,now);
}
const g={type:"gentle_sweat",at:[10,28.5,39],description:"C  /  09:00\nPerfect Pace • 3 rounds\nRow / Ski / Bike, 45s on + 15s changeover each @ RPE 6"};
for(let n=0;n<540;n++){
 const c=cue(g,2340+n);
 assert.equal(c.round,1+Math.floor(n/180));
 assert.equal(c.station,Math.floor(n/60)%3);
 assert.equal(c.switching,n%60>=45);
 assert.equal(c.time,"00:"+String((c.switching?60:45)-n%60).padStart(2,"0"));
}
assert.equal(cue(g,2865).label,"마무리");
assert.equal(cue(g,2880).running,false);
assert.equal(cue({...g,pin:"C"},0).time,"고정");
assert.equal(cue({...g,description:g.description.replace("45s","30s")},2340).pace,undefined);
const s={type:"gentle_strength",at:[10,27,40],description:"B  /  12:00\nEvery 3:00 × 4\n6–8 Strict Pull-Ups\n6–8 Box Pike Push-Ups\n\nC  /  08:00\nAMRAP 8\n12 KB Goblet Reverse Lunges\n10 Double DB Rows\n8 KB Goblet Squats\nScore • Total reps\nLoad • KB 24/16 kg"};
for(let i=0;i<720;i++) assert.equal(cue(s,1620+i,"B").label,"세트 "+(1+Math.floor(i/180))+" / 4");
for(let i=0;i<480;i++)assert.deepEqual(cue(s,2400+i).lines,s.description.split("\n").slice(6,11));
assert.equal(cue(s,2340,"B").time,"완료");
const b={type:"bomb_sweat",at:[10,23,36],description:"A  /  12:00\nBike / Ski / Row • 4:00 each\n2 rounds of 15s sprint + 105s recovery"};
for(let i=0;i<720;i++)assert.equal(cue(b,600+i,"A").label,i%120<15?"전력":"회복");
assert.deepEqual(setGroups([{weight:50},{weight:50},{weight:55},{}]),[{kg:50,start:1,end:2},{kg:55,start:3,end:3},{kg:undefined,start:4,end:4}]);
console.log("TV clocks and stable exercise lists passed");