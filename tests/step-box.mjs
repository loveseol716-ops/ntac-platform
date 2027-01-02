import assert from "node:assert/strict";
import {loads,validate} from "../web/src/groups/weekEdit.js";
const row={block:"B",label:"이동 방식",kind:"g",v:["스텝","스텝","점프"]};
const draft={description:"ATHLETE  /  W01\n\nB  /  10:00\n12 Box Step-Overs",scales:[row],at:[10,25,40],ops:"test",movements:[]};
assert.equal(validate(draft),"");
assert.ok(validate({...draft,scales:[{...row,label:"박스",v:Array(3).fill("50/40cm")}]}));
assert.deepEqual(loads("Load • Box 50/40cm · Box Jump 50 cm · Step 40cm · DB 15/10 kg · Wall Walk Full 25 cm").map(e=>e.value),["15/10","25cm"]);
