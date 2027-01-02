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
const slots = {};
let chosen;
const receiver = createReceiver({requestDevice:async()=>chosen},(id,next)=>slots[id]=next);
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
assert.ok(slots[5].error);
assert.equal(slots[5].sample,undefined);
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
console.log("6 simulated sensors passed");
