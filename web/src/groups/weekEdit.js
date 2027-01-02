import {scaleLabel} from "./seasonEnglish.js";

export const sections=text=>text.split(/\n[ \t]*\n(?=[^\n]+\s+\/\s+)/).map(part=>{
 const [header,...rest]=part.split("\n");
 return {header,key:header.split(/\s+\/\s+/)[0],body:rest.join("\n")};
});
export const joinSections=parts=>parts.map(p=>p.header+(p.body?"\n"+p.body:"")).join("\n\n");
export const signature=s=>JSON.stringify([s.label,s.kind,s.v]);
const simple=s=>s.toLowerCase().replace(/\s/g,"").replace(/x2/g,"×2");
export function loads(body){
 const entries=[];
 for(const line of body.split("\n").filter(l=>/^Load\s*•/i.test(l))){
  for(const piece of line.replace(/^Load\s*•/i,"").split("·")){
   const match=piece.trim().match(/^(.+?)\s+(\d+(?:\.\d+)?(?:\/\d+(?:\.\d+)?)?)\s*(kg|cm)$/i);
   if(match)entries.push({key:simple(match[1]),label:match[1],value:match[2]+(match[3].toLowerCase()==="cm"?"cm":"")});
  }
 }
 return entries;
}
export const matches=(list,label)=>list.filter(e=>e.key===simple(scaleLabel(label)));
export const stepBox = (row,body) => /^Box$/i.test(scaleLabel(row.label)) && /\bBox Step[- ]Overs?\b/i.test(body||"");
export function boxPair(value){
 const pair=/^(\d*)\/(\d*)cm$/.exec(value);
 return pair?pair.slice(1):["",""];
}
export function boxValue(pair){
 return pair.some(Boolean)?pair.join("/")+"cm":"코치 확인";
}
export function linkedScales(original,edit){
 const old=sections(original.description),now=sections(edit.description);
 return edit.scales.map(row=>{
  const body=now.find(b=>b.key===row.block)?.body;
  if(stepBox(row,body)){
   const h=loads(body).find(v=>v.key==="box");
   const value=h&&/^\d+\/\d+cm$/.test(h.value)?h.value:row.v[2];
   return {...row,v:Array(3).fill(value)};
  }
  const base=original.scales.filter(r=>r.block===row.block&&r.label===row.label);
  if(base.length!==1||base[0].v[2]!==row.v[2])return row;
  const values=parts=>matches(loads(parts.find(b=>b.key===row.block)?.body||""),row.label);
  const before=values(old),after=values(now);
  if(before.length!==1||after.length!==1||simple(before[0].value)!==simple(row.v[2])||before[0].value===after[0].value)return row;
  return {...row,v:[row.v[0],row.v[1],after[0].value]};
 });
}

// Keep the original ratios across keystrokes. Editor-only fields never reach the RPC.
const weightParts=value=>{
 const text=value.trim().replace(/\s*kg\b/gi,"").replace(/\s*\/\s*/g,"/");
 if(!/^\d+(?:\.\d+)?(?:\/\d+(?:\.\d+)?)?$/.test(text))return null;
 return text.split("/").map(Number);
};
export function ratioValues(basis,top){
 const old=weightParts(basis[2]),next=weightParts(top);
 if(!old||!next||old.length!==next.length||old.some(v=>v===0))return null;
 const result=basis.slice(0,2).map(value=>{
  const parts=weightParts(value);
  if(!parts||parts.length!==old.length)return null;
  return parts.map((v,i)=>next[i]===old[i]?v:Math.round((v*next[i]/old[i]+Number.EPSILON)*100)/100).join("/");
 });
 return result.some(v=>v!==null)?result:null;
}
export function levelRow(row){
 const {_basis:base,_manual:manual=[],...clean}=row;
 if(!base||row.kind!=="s"||row.v[2]===base[2])return clean;
 const values=ratioValues(base,row.v[2]);
 if(!values)return clean;
 return {...clean,v:row.v.map((value,i)=>i<2&&!manual[i]&&values[i]!=null?values[i]:value)};
}
export function editLevel(row,index,value){
 const manual=[...(row._manual||[])];
 if(index<2)manual[index]=true;
 return {v:row.v.map((v,i)=>index===i?value:v),_manual:manual};
}
export function changes(x,draft){
 const prev=sections(x.description),next=sections(draft.description);
 const diff=[];
 next.forEach((p,i)=>{
  if(p.body!==prev[i]?.body||p.header!==prev[i]?.header)diff.push(p.key+" 운동표 변경");
 });
 if(x.ops!==draft.ops)diff.push("코치 메모 변경");
 if(draft.complex_pct!=null&&draft.complex_pct!==x.complex_load?.pct)diff.push("콤플렉스 비율 "+draft.complex_pct+"%");
 for(const [i,k] of [..."ABC"].entries()){
  if(x.at[i]!==draft.at[i])diff.push(k+" 시작 "+x.at[i]+" → "+draft.at[i]+"분");
  const rows=o=>o.scales.filter(r=>r.block===k);
  const old=rows(x),updated=rows(draft);
  for(const r of updated){
   const was=old.find(s=>s.label===r.label);
   if(!was)diff.push(k+" · "+scaleLabel(r.label)+" 추가");
   else if(signature(was)!==signature(r))diff.push(k+" · "+scaleLabel(r.label)+" 변경");
  }
  old.filter(r=>!updated.some(s=>s.label===r.label)).forEach(r=>diff.push(k+" · "+scaleLabel(r.label)+" 삭제"));
 }
 if(JSON.stringify(x.movements)!==JSON.stringify(draft.movements))diff.push("메인 중량 추천 조건 변경");
 return diff;
}
export function validate(d){
 const empty=sections(d.description).slice(1).find(p=>!p.body.trim());
 if(empty)return empty.key+" 구간에 내용을 입력하세요.";
 if(!d.ops.trim()||d.ops.length>3000)return "코치 메모를 1~3,000자로 입력하세요.";
 if(/[가-힣ㄱ-ㅎㅏ-ㅣ]/.test(d.description))return "회원용 운동표는 영어로 작성하세요. 한국어는 코치 메모에 적을 수 있어요.";
 if(d.at.some((v,i)=>v===""||v<0||v>60||(i&&v<d.at[i-1])))return "TV 시작 시간을 A, B, C 순서로 확인하세요.";
 for(const row of d.scales){
  const body=sections(d.description).find(p=>p.key===row.block)?.body;
  if(!stepBox(row,body))continue;
  if(row.v[2]!=="코치 확인"&&!boxPair(row.v[2]).every(v=>/^[1-9]\d{0,2}$/.test(v)))return "박스 높이는 남녀 모두 입력하거나 두 칸을 비워 주세요.";
  if(loads(body).some(e=>e.key==="box"&&e.value!==row.v[2]))return "박스 높이는 남/여 순서로 입력해 주세요.";
 }
 const invalid=d.scales.find(s=>!s.label.trim()||s.v.some(v=>!v.trim()||v.length>32));
 if(invalid)return invalid.block+" 구간의 TV 항목과 L1~L3 값을 모두 입력하거나 빈 항목을 삭제하세요.";
 const m=d.movements[0];
 if(m?.training_type==="strength"&&(!m.label.trim()||m.sets.some(s=>!Number.isInteger(s.reps)||s.reps<1||s.reps>30||s.rir===""||s.rir<0||s.rir>5)))return "A 구간의 종목과 세트별 횟수·RIR를 확인하세요.";
 if(d.complex_pct!=null&&!(d.complex_pct>=1&&d.complex_pct<=150))return "A 구간의 훈련 중량 비율을 확인하세요.";
 return "";
}

export function equipment(label,blockText=""){
 const k=scaleLabel(label).toLowerCase();
 if(/\bkb(?:s|x2)?\b|kettlebell|케틀벨|캐틀벨/i.test(k))return "kb";
 if(/\bdb(?:s|x2)?\b|dumbbell|덤벨/i.test(k))return "db";
 if(/^(press|pullover|snatch)$/.test(k)&&/\bdb\b|dumbbell/i.test(blockText))return "db";
 return "";
}
export function nearestLoad(value,weights){
 const numbers=weightParts(value);
 if(!weights?.length||!numbers||!numbers.every(Number.isFinite))return value;
 return numbers.map(n=>n===0?0:weights.reduce((best,x)=>{
  const delta=Math.abs(x-n)-Math.abs(best-n);
  return delta<0||delta===0&&x<best?x:best;
 })).join("/");
}
export function stockRow(row,weights){
 const top=nearestLoad(row.v[2],weights);
 const calculated=levelRow({...row,v:[row.v[0],row.v[1],top]});
 return {...calculated,v:calculated.v.map(v=>nearestLoad(v,weights))};
}
export function stockDescription(description,inventory,original,rows){
 return joinSections(sections(description).map(p=>{
  const body=p.body.replace(/^Load\s*•.*$/gmi,line=>line.replace(/(•|·)([ \t]*)([^·\n]+?)([ \t]+)(\d+(?:\.\d+)?(?:\/\d+(?:\.\d+)?)?)([ \t]*kg)\b/gi,
   (full,sep,space,label,gap,value,unit)=>{
    const weights=inventory[equipment(label,p.body)];
    if(!weights)return full;
    const match=list=>list.filter(r=>r.block===p.key&&simple(scaleLabel(r.label))===simple(label));
    const old=match(original),now=match(rows);
    const input=old.length===1&&now.length===1&&old[0].v[2]===value&&weightParts(now[0].v[2])?now[0].v[2]:value;
    return sep+space+label+gap+nearestLoad(input,weights)+unit;
   }));
  return {...p,body};
 }));
}
