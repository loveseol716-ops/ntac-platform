import assert from "node:assert/strict";
import { createReceiver, liveBpm } from "../web/src/groups/heartRateReceiver.js";
const sensors = Array.from({length:6},(_,id)=>{
  const sensor = Object.assign(new EventTarget(),{id, value:new DataView(Uint8Array.of(0,120+id).buffer)});
  sensor.gatt = {
    async connect(){this.connected=true;return this},
    disconnect(){this.connected=false},
    async getPrimaryService(){return {getCharacteristic:async()=>sensor}}
  };
  sensor.startNotifications=async()=>{};
  return sensor;
});
import { mock } from "node:test";
mock.timers.enable({apis:["setTimeout"]});
const slots = {};
let selections=0;
let chosen;
const receiver = createReceiver({requestDevice:async()=>{ selections++;return chosen; }},(id,next)=>slots[id]=next);
chosen=sensors[0];
await receiver.connect(0);
await receiver.connect(1);
assert.match(slots[1].error,/이미/);
for(let i=1;i<6;i++){
  chosen=sensors[i];
  await receiver.connect(i);
}
for(const s of sensors){
  s.dispatchEvent(new Event("characteristicvaluechanged"));
  const {sample}=slots[s.id];
  assert.equal(liveBpm(sample,sample.received),120+s.id);
  assert.equal(liveBpm(sample,sample.received+5001),null);
}
chosen.dispatchEvent(new Event("gattserverdisconnected"));
assert.equal(slots[5].retries,1);
assert.equal(slots[5].sample,null);
const count=selections;
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const connect=chosen.gatt.connect;
chosen.gatt.connect=async()=>{throw new Error("out of range")};
mock.timers.tick(1000);
await flush();
assert.equal(slots[5].retries,2);
chosen.gatt.connect=connect;
mock.timers.tick(2000);
await flush();
assert.equal(slots[5].recovered,0);
chosen.dispatchEvent(new Event("characteristicvaluechanged"));
assert.equal(slots[5].recovered,1);
assert.equal(slots[5].sample.bpm,125);
assert.equal(selections,count);
mock.timers.tick(12000);
await flush();
assert.equal(slots[5].retries,1);
receiver.stop(5);
mock.timers.tick(1000);
await flush();
assert.equal(chosen.gatt.connected,false);
receiver.clear();
for(const s of sensors){
  s.dispatchEvent(new Event("characteristicvaluechanged"));
  assert.equal(s.gatt.connected,false);
  assert.equal(slots[s.id].sample,undefined);
}
const pending=receiver.connect(0);
receiver.clear();
await pending;
assert.equal(chosen.gatt.connected,false);
mock.timers.reset();
console.log("6 simulated sensors passed");
