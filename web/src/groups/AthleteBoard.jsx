import "./AthleteBoard.css";
export function AthleteBoard({description,title}){
 const [head,...sections]=description.trim().split(/\n\s*\n/);
 const [,week,...names]=head.split(/\s+\/\s+/);
 const blocks=sections.filter(s=>/^[ABC] +\//.test(s));
 const render=(s,i)=>{
   const [header,...lines]=s.split("\n"),[label,time]=header.split(/\s+\/\s+/);
   const main=blocks.includes(s);
   return <div className={main?"aw-block":"aw-strip"} key={i}>
     <div className="aw-meta"><b>{label}</b><span>{time}</span></div>
     <div>{lines.map((l,j)=><div className={l.startsWith("Load •")?"aw-load":l.startsWith("Score •")?"aw-score":main&&!j?"aw-rule":"aw-line"} key={j}>{l}</div>)}</div>
   </div>
 };
 return <article className="aw" lang="en">
   <div className="aw-top"><div><div className="aw-eyebrow">{week}　/　{title}</div><div className="aw-name">{names.join(" / ")}</div></div><b>ATHLETE</b></div>
   {sections.filter(s=>s.startsWith("WARM-UP")).map(render)}
   <div className="aw-grid" style={{"--count":Math.max(1,blocks.length)}}>{blocks.map(render)}</div>
   {sections.filter(s=>!s.startsWith("WARM-UP")&&!blocks.includes(s)).map(render)}
 </article>
}