import {sections} from "./weekEdit.js";

export function blockCue(plan, stage) {
  const part = sections(plan.description || "").find(p=>p.key===stage);
  const lines = (part?.body || "").split("\n").map(l=>l.trim()).filter(l=>l && !/^Load\s*•/i.test(l));
  const pace=plan.type==="gentle_sweat" && stage==="C" &&
    lines[0]==="Perfect Pace • 3 rounds" &&
    lines[1]==="Row / Ski / Bike, 45s on + 15s changeover each @ RPE 6";
  return {lines, title:stage, pace};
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
