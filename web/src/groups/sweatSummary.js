export const elapsed=n=>Math.floor(n/60)+":"+String(n%60).padStart(2,"0");
function day(date){return new Date(Date.parse(date)+9*3600000).toISOString().slice(0,10)}
export function summarize(row){
 const zones=[0,0,0,0,0,0],slots=row.duration_minutes*12,points=[];
 let sum=0,peak=0;
 for(const [s,v] of Object.entries(row.readings)){
  if(+s<0||+s>=slots||!Number.isInteger(v)||v<1||v>255)continue;
  const z=row.maximum?[50,60,70,80,90].filter(n=>n*row.maximum<=100*v).length:0;
  zones[z]+=5;sum+=v;peak=Math.max(peak,v);points.push([+s,v,z])
 }
 return {...row,zones,slots,points,sum,peak,high:row.maximum?zones[4]+zones[5]:null,
 avg:points.length?Math.round(sum/points.length):null,coverage:Math.floor(100*points.length/slots)}
}
export function trend(rows,period){
 const groups=new Map();
 for(const r of rows){
  if(r.coverage<90)continue;
  const d=new Date(day(r.starts_at)+"T00:00:00Z");
  d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);
  const key=period==="month"?day(r.starts_at).slice(0,7):d.toISOString().slice(0,10);
  const a=groups.get(key)||{key,n:0,sum:0,count:0};a.n++;a.sum+=r.sum;a.count+=r.points.length;groups.set(key,a)
 }
 return Array.from(groups.values(),a=>({...a,avg:Math.round(a.sum/a.count)}))
}
export function isSweat(c){return /sweat|스웻|스웨트/i.test([c?.class_type_id,c?.title].join(" "))}
