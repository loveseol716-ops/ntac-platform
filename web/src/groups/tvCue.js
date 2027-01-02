export function setGroups(sets) {
  const ranges=[];
  for (const [i,s] of sets.entries()) {
    const last=ranges[ranges.length-1];
    if (last && last.kg===s?.weight) last.end=i+1;
    else ranges.push({start:i+1,end:i+1,kg:s?.weight});
  }
  return ranges;
}
