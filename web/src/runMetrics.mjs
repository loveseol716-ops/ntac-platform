export const shift=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10)
export const km=m=>Number((m/1000).toFixed(3)).toLocaleString('ko-KR')
export const clock=t=>[Math.floor(t/60),Math.round(t)%60].map((v,i)=>String(v).padStart(i?2:1,'0')).join(':')
export const pace=r=>r.meters?clock(Math.round(1000*r.seconds/r.meters)):'—'
export const score=(r,g)=>g?.meters||g?.runs?Math.floor(100*Math.min(1,g.meters?r.meters/g.meters:1,g.runs?r.runs/g.runs:1)):null
export function total(list,start,end){
 const rows=list.filter(e=>e.day>=start&&e.day<=end)
 return {rows,runs:rows.length,meters:rows.reduce((a,b)=>a+b.meters,0),seconds:rows.reduce((a,b)=>a+b.seconds,0)}
}
export function period(day,week,unit,delta=0){
 const [y,m]=day.split('-').map(Number)
 const first=(off)=>new Date(Date.UTC(y,unit==='월'?m-1+off:12*off,1)).toISOString().slice(0,10)
 const start=unit==='주'?shift(week,delta*7):first(delta)
 const end=unit==='주'?shift(start,6):shift(first(delta+1),-1)
 const chunks=[]
 for(let i=0;i<(unit==='주'?7:unit==='월'?5:12);i++){
  const a=unit==='년'?start.slice(0,5)+String(i+1).padStart(2,'0')+'-01':shift(start,i*(unit==='주'?1:7))
  if(a>end)break
  const b=unit==='년'?new Date(Date.UTC(+a.slice(0,4),i+1,0)).toISOString().slice(0,10):shift(a,unit==='주'?0:6)
  chunks.push([a,b>end?end:b,unit==='주'?'월화수목금토일'[i]:unit==='년'?(i+1)+'월':(+a.slice(-2))+'일~'])
 }
 return {start,end,chunks}
}