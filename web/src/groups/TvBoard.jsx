import {scaleLabel,scaleValue} from "./seasonEnglish.js";
import {setGroups} from "./tvCue.js";

const lime="#d8f589", mint="#a2dec6", pale="#f4f8f6", dim="#b8cbc5";
function Word({x,y,size,width,color=pale,right=false,children}) {
  const value=String(children??"");
  const units=Array.from(value).reduce((sum,c)=>sum+(/[가-힣]/.test(c)?1:/[il .:]/.test(c)?.33:/[MW]/.test(c)?.95:.65),0);
  return <text x={x} y={y} fontSize={Math.min(size,width/Math.max(1,units))}
    fontWeight={750} fill={color} textAnchor={right?"end":"start"}>{value}</text>;
}
function Tile({x,y,w,h,fill="#18292a"}){
  return <rect x={x} y={y} width={w} height={h} rx={22} fill={fill}/>;
}
function Work({cue}){
  const lines=cue.lines.filter(l=>!/^Score\s*•/.test(l));
  const score=cue.lines.find(l=>/^Score\s*•/.test(l));
  const format=lines.length>1?lines.shift():"";
  const items=lines.length===1 && /^\d+ .+ \+ \d+ .+ \+ \d+ /.test(lines[0])?lines[0].split(" + "):lines;
  const rows=items.length===1 && cue.title==="WARM-UP"?items[0].split(" • "):items.length?items:["코치 안내를 확인하세요"];
  const numbered=rows.every(line=>/^(\d+(?:[–-]\d+)?)\s+[A-Za-z]/.test(line));
  const h=600/rows.length;
  return <g>
    <Word x={44} y={175} width={score?1020:1504} size={65} color={mint}>{format||"준비 동작"}</Word>
    {score&&<Word x={1555} y={174} right width={455} size={43} color={lime}>{score}</Word>}
    {rows.map((line,i)=>{
      const m=numbered&&line.match(/^(\d+(?:[–-]\d+)?)\s+([A-Za-z].*)$/);
      const y=207+i*h;
      return <g key={i}>
        <Tile x={40} y={y} w={1520} h={h-17} fill={i%2?"#17292b":"#12352e"}/>
        {m&&<Word x={83} y={y+h*.61} width={250} size={Math.min(126,h*.55)} color={lime}>{m[1]}</Word>}
        <Word x={m?355:83} y={y+h*.60} width={m?1162:1430} size={Math.min(97,h*.5)}>{m?m[2]:line}</Word>
      </g>;
    })}
  </g>;
}
function PaceGuide(){
  return <g>
    <Tile x={40} y={112} w={1520} h={322} fill="#104637"/>
    <Word x={80} y={242} width={1420} size={108} color={lime}>Row → Ski → Bike</Word>
    <Word x={80} y={366} width={1420} size={68}>3라운드 · 45초 운동 · 15초 교대</Word>
  </g>;
}
export function TvBoard({plan,stage,cue,members,work=false,load=false,page=0,reminder}){
  const pace=cue?.pace&&!work&&members.every(r=>r.skills.filter(s=>s.block==="C").length===1&&r.skills.some(s=>s.block==="C"&&s.label==="페이스"));
  const block=stage==="WARM-UP"?"A":stage;
  const heading=load?load:pace?"Perfect Pace":plan.name;
  const sub=work?"MOVEMENT GUIDE":load?"MAIN LOAD · kg":pace?"PERSONAL RPE":"PERSONAL GUIDE";
  return <main style={{height:"100vh",background:"#0a1315",overflow:"hidden"}}>
    <svg width="100%" height="100%" viewBox="0 0 1600 900" style={{fontFamily:"system-ui, sans-serif"}} aria-label={heading}>
      <rect width={1600} height={900} fill="#0a1315"/>
      <Word x={43} y={75} width={975} size={56}>{stage+"   /   "+heading}</Word>
      <Word x={1557} y={71} right width={520} size={37} color={mint}>{plan.pin&&plan.pin!=="auto"?"MANUAL  ·  "+stage:sub}</Word>
      {work?<Work cue={cue}/>:<g>
        {pace&&<PaceGuide/>}
        {!members.length&&<Word x={48} y={617} size={62} width={1450}>참여 회원 대기 중</Word>}
        {members.slice(0,6).map((r,i)=>{
          const x=40+(i%2)*770,y=(pace?480:116)+Math.floor(i/2)*(pace?116:232);
          const fields=load?r.fields:r.skills.filter(s=>block==="ALL"||s.block===block).map(s=>({
            label:(s.block!==block?s.block+" · ":"")+(s.label==="기록 없을 때 첫 봉"?"기록 없을 때":scaleLabel(s.label)),value:scaleValue(s.value)
          }));
          const start=(page%Math.max(1,Math.ceil(fields.length/3)))*3;
          const rows=fields.slice(start,start+3),n=rows.length;
          const h=pace?104:218;
          return <g key={i}>
            <Tile x={x} y={y} w={750} h={h} fill={i%2?"#17292b":"#12352e"}/>
            <Word x={x+26} y={y+(pace?70:62)} size={pace?48:54} width={pace?330:690} color={lime}>{r.name}</Word>
            {!n&&<Word x={x+25} y={y+(pace?95:157)} width={680} size={36}>코치 안내 확인</Word>}
            {rows.map((f,j)=>{
              const baseline=pace?y+73:y+(n===1?169:n===2?126+j*65:109+j*46);
              const size=pace?62:n===1?78:n===2?53:40;
              const cut=f.label?.length>13?356:f.label==="기록 없을 때"?310:245;
              return <g key={j}>
                {!pace&&<Word x={x+26} y={baseline} size={Math.min(42,size)} width={cut-34} color={dim}>{f.label}</Word>}
                <Word x={x+724} y={baseline} right size={size} width={pace?335:724-cut}>{f.value}</Word>
              </g>
            })}
          </g>;
        })}
      </g>}
      {!reminder?.pending_count&&<Word x={44} y={878} width={1510} size={32} color={dim}>{pace?"각 기구의 첫 라운드 칼로리와 차이가 가장 적으면 승리":work?"NOLTO   /   "+plan.name:load?"개인별 추천 중량   ·   자세를 우선하고 코치 안내에 따라 조절하세요.":block==="A"?"기록이 없을 때만 웜업 첫 봉을 참고하세요. 메인 중량은 TV1에서 확인하세요.":"× 2는 한 손 기준   ·   코치 안내에 따라 조절하세요."}</Word>}
    </svg>
  </main>;
}

export function loadCards(rows,m){
  if(!m?.sets?.length || m.training_type!=="strength" || m.unit!=="kg") return null;
  const cards=rows.map(r=>{
    const sets=r.recommendations?.[m.id]?.sets;
    const ranges=setGroups(m.sets.map((_,i)=>sets?.[i]));
    return {name:r.name,fields:ranges.map(g=>({
      label:"Set "+g.start+(g.end!==g.start?"–"+g.end:""),
      value:g.kg!=null?g.kg+" kg":m.id==="s1-bomb_strength-6"?"Coach · 1RM":"코치와 중량 결정"
    }))};
  });
  return cards.length<=6&&cards.every(c=>c.fields.length<=3)?cards:null;
}
