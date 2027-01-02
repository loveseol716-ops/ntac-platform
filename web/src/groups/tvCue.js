import {sections} from "./weekEdit.js";

export const mmss = n => [Math.floor(n/60),n%60].map(x=>String(x).padStart(2,"0")).join(":");

export function liveCue(plan, stage, starts, now) {
  const part = sections(plan.description || "").find(p=>p.key===stage);
  const lines = (part?.body || "").split("\n").map(l=>l.trim()).filter(l=>l && !/^Load\s*•/i.test(l));
  const duration = part?.header.match(/(\d+):([0-5]\d)$/);
  const total = duration ? +duration[1]*60 + +duration[2] : 0;
  const pinned = plan.pin && plan.pin!=="auto";
  const startMin = stage==="WARM-UP" ? 0 : plan.at["ABC".indexOf(stage)];
  const elapsed = Math.floor((now-Date.parse(plan.anchor||starts))/1000-startMin*60);
  const running = !pinned && elapsed>=0 && elapsed<total;
  const out = {lines, total, running, elapsed, title:stage, label:pinned?"코치 진행":elapsed<0?"시작 전":"구간 종료",
    time:running?mmss(total-elapsed):pinned?"고정":elapsed<0?"대기":"완료"};
  if (running) out.label="남은 시간";
  const every = lines[0]?.match(/^Every (\d+):([0-5]\d)\s*×\s*(\d+)/);
  if (every && running) {
    const period=+every[1]*60 + +every[2];
    if(period && period*Number(every[3])===total) {
      out.label="세트 "+(1+Math.floor(elapsed/period))+" / "+every[3];
      out.time=mmss(period-elapsed%period);
    }
  }
  // Derive interval cues only for a matching prescription. Edits fall back to the block clock.
  if(plan.type==="gentle_sweat" && stage==="C" && total===540 &&
    /^Perfect Pace • 3 rounds$/i.test(lines[0]) &&
    /^Row \/ Ski \/ Bike, 45s on \+ 15s changeover each @ RPE 6$/i.test(lines[1])) {
    out.pace=true;
    if (running) {
      const sec=elapsed%60;
      out.round=1+Math.floor(elapsed/180);
      out.station=Math.floor(elapsed/60)%3;
      out.switching=sec>=45;
      out.label=out.switching?(elapsed>=525?"마무리":"교대"):"운동";
      out.time=mmss((out.switching?60:45)-sec);
    }
  }
  if(plan.type==="bomb_sweat" && stage==="A" && total===720 && running &&
    lines[0]==="Bike / Ski / Row • 4:00 each" && lines[1]==="2 rounds of 15s sprint + 105s recovery") {
    const sec=elapsed%120;
    out.label=sec<15?"전력":"회복";
    out.time=mmss((sec<15?15:120)-sec);
    out.sprint=(1+Math.floor(elapsed/240))+" / 3   ·   "+(1+Math.floor(elapsed/120)%2)+" / 2";
  }
  return out;
}

export function setGroups(sets) {
  const ranges=[];
  for (const [i,s] of sets.entries()) {
    const last=ranges[ranges.length-1];
    if (last && last.kg===s?.weight) last.end=i+1;
    else ranges.push({start:i+1,end:i+1,kg:s?.weight});
  }
  return ranges;
}
