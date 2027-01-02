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
function ProfileGrid({members,page}){
  const offset=(page%Math.max(1,Math.ceil(members.length/6)))*6;
  const shown=members.slice(offset,offset+6);
  const columns=shown.length<2?1:2;
  const height=696/Math.max(1,Math.ceil(shown.length/columns));
  const width=1540/columns;
  const level=n=>[1,2,3].includes(n)?"L"+n:"—";
  if(!shown.length)return <Word x={52} y={482} width={1470} size={76}>참여 회원 대기 중</Word>;
  return <g>{shown.map((r,i)=>{
    const x=40+(i%columns)*width,y=116+Math.floor(i/columns)*height;
    const left=x+42, middle=x+width*.52;
    const size=Math.min(72,height*.24);
    return <g key={i}>
      <Tile x={x} y={y} w={width-20} h={height-16} fill={i%2?"#17292b":"#12352e"}/>
      <Word x={left} y={y+height*.42} width={width-110} size={Math.min(124,height*.34)} color={lime}>{r.name}</Word>
      <Word x={left} y={y+height*.79} width={width*.4} size={size}>{"근력  "+level(r.strength)}</Word>
      <Word x={middle} y={y+height*.79} width={width*.4} size={size}>{"짐네스틱  "+level(r.gym)}</Word>
    </g>;
  })}</g>;
}
export function TvBoard({plan,stage,members,profile=false,load=false,page=0,reminder}){
  const block=stage==="WARM-UP"?"A":stage;
  const heading=profile?"참여 회원":load||plan.name;
  const sub=profile?"ATHLETE PROFILE":load?"MAIN LOAD · kg":"PERSONAL GUIDE";
  return <main style={{height:"100vh",background:"#0a1315",overflow:"hidden"}}>
    <svg width="100%" height="100%" viewBox="0 0 1600 900" style={{fontFamily:"system-ui, sans-serif"}} aria-label={heading}>
      <rect width={1600} height={900} fill="#0a1315"/>
      <Word x={43} y={75} width={975} size={56}>{stage+"   /   "+heading}</Word>
      <Word x={1557} y={71} right width={520} size={37} color={mint}>{plan.pin&&plan.pin!=="auto"?"MANUAL  ·  "+stage:sub}</Word>
      {profile?<ProfileGrid members={members} page={page}/>:<g>
        {!members.length&&<Word x={48} y={617} size={62} width={1450}>참여 회원 대기 중</Word>}
        {members.slice(0,6).map((r,i)=>{
          const x=40+(i%2)*770,y=116+Math.floor(i/2)*232;
          const fields=load?r.fields:r.skills.filter(s=>block==="ALL"||s.block===block).map(s=>({
            label:(s.block!==block?s.block+" · ":"")+(s.label==="기록 없을 때 첫 봉"?"기록 없을 때":scaleLabel(s.label)),value:scaleValue(s.value)
          }));
          const drills=fields.length===4 && fields.every(f=>/^\d+(?:회|초)\s+/.test(f.value));
          if(drills) return <g key={i}>
            <Tile x={x} y={y} w={750} h={218} fill={i%2?"#17292b":"#12352e"}/>
            <Word x={x+24} y={y+48} width={690} size={46} color={lime}>{r.name}</Word>
            {fields.map(({value},j)=>{
              const [amount,...exercise]=value.split(/\s+/);
              return <g key={j}>
                <Word x={x+26} y={y+88+j*39} size={34} width={554}>{exercise.join(" ")}</Word>
                <Word x={x+724} y={y+88+j*39} right size={36} width={130} color={mint}>{amount}</Word>
              </g>;
            })}
          </g>;
          const start=(page%Math.max(1,Math.ceil(fields.length/3)))*3;
          const rows=fields.slice(start,start+3),n=rows.length;
          const h=218;
          return <g key={i}>
            <Tile x={x} y={y} w={750} h={h} fill={i%2?"#17292b":"#12352e"}/>
            <Word x={x+26} y={y+62} size={54} width={690} color={lime}>{r.name}</Word>
            {!n&&<Word x={x+25} y={y+157} width={680} size={36}>코치 안내 확인</Word>}
            {rows.map((f,j)=>{
              const baseline=y+(n===1?169:n===2?126+j*65:109+j*46);
              const size=n===1?78:n===2?53:40;
              const cut=f.label?.length>13?356:f.label==="기록 없을 때"?310:245;
              return <g key={j}>
                <Word x={x+26} y={baseline} size={Math.min(42,size)} width={cut-34} color={dim}>{f.label}</Word>
                <Word x={x+724} y={baseline} right size={size} width={724-cut}>{f.value}</Word>
              </g>
            })}
          </g>;
        })}
      </g>}
      {!reminder?.pending_count&&<Word x={44} y={878} width={1510} size={32} color={dim}>{profile?"NOLTO TRAINING CLUB":load?"개인별 추천 중량   ·   자세를 우선하고 코치 안내에 따라 조절하세요.":block==="B"&&plan.type==="bomb_sweat"?"내 동작 기준":block==="C"&&plan.type==="gentle_sweat"?"나의 목표 강도":block==="A"?"기록이 없을 때만 웜업 첫 봉을 참고하세요. 메인 중량은 TV1에서 확인하세요.":"× 2는 한 손 기준   ·   코치 안내에 따라 조절하세요."}</Word>}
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
