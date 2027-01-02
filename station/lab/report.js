const dash=x=>x??'—'
function stats(arr){return `<div class=stats>${arr.map(([k,v])=>`<div><span>${k}</span><b>${v}</b></div>`).join('')}</div>`}
function plot(data,max){
 let lines=''
 for(let t=0;t<3000;t+=10){
  const v=data[t]
  if(!valid(v))continue
  const y=(210-v)*1.42
  lines+=`<rect x="${t/5}" y="${y}" width="2.1" height="${202-y}" fill="${colors[zone(v,max)??0]}"/>`
 }
 return `<svg class=chart viewBox="0 0 600 205" role=img aria-label="수업 50분간 심박 변화">${lines}</svg><div class="spread mut axis">${[0,10,20,30,40,50].map(n=>`<span>${n}분</span>`).join('')}</div>`
}
function report(){
 const data=demo[b][idx],max=noMax?null:maxima[idx],s=summary(b,data,max)
 const key='ntac-lab:v2:'+b+':'+idx
 let saved=false
 try{saved=!!localStorage.getItem(key)}catch{}
 const prior=summary(b,example(b,idx,true),max),delta=compare(s,prior)
 const top=s.zones.indexOf(Math.max(...s.zones))
 return `<article class=review><div class=eyebrow>${names[idx]}　/　W01　/　가상 기록</div><h1>${plans[b].name}</h1>
 <section><div class=spread><h2>수업 전체 심박</h2><span class="mut help">수신율 ${s.coverage}%</span></div>
 ${stats([['평균 BPM',dash(s.avg)],['최고 BPM',dash(s.peak)],['Z4 + Z5',s.high===null?'—':timeFmt(s.high)]])}
 ${plot(data,max)}
 <p class=help>수업 50분 중 ${timeFmt(s.n)} 수신 · 준비와 이동 시간 포함${s.n!==s.total?' · 빈 부분은 신호 누락':''}</p></section>
 ${!max?'<section>최대심박을 입력하면 영역별 시간과 이전 수업 비교를 볼 수 있어요.</section>':`<section><div class=spread><h2>영역별 시간</h2><span class="mut help">최대심박 ${max} BPM</span></div>
 ${[5,4,3,2,1,0].map(z=>`<div class=bar style="--z:${colors[z]}"><span style="color:var(--z)">${z?'Z'+z:'&lt; Z1'}</span><div><i style="width:${100*s.zones[z]/s.n}%"></i></div><b>${timeFmt(s.zones[z])}</b></div>`).join('')}
 <p class=help>가장 오래 머문 영역은 ${top?'Z'+top:'Z1 미만'} · 수신 시간의 ${Math.round(100*s.zones[top]/s.n)}%</p></section>
 <section><h2>지난 수업과 비교</h2>
 ${delta===null?'<p>수신율이 90% 미만이라 비교를 보류했어요.</p>':`<p class=help>같은 유형의 50분 수업 · 고강도 구간(Z4 + Z5)</p>
 <div class="spread line"><div><small>지난 수업</small><h2>${timeFmt(prior.high)}</h2></div><div><small>이번 수업</small><h2>${timeFmt(s.high)}</h2></div><b class=lime>${delta===0?'동일':timeFmt(Math.abs(delta))+(delta>0?' 증가':' 감소')}</b></div>
 <p class=compare><span>평균 ${prior.avg} → ${s.avg} BPM</span><span>최고 ${prior.peak} → ${s.peak} BPM</span></p>`}</section>`}
 <section><h2>기록 저장 테스트</h2><p>이 브라우저에 가상 회원 요약만 저장합니다. 원본 심박과 실제 회원 계정에는 접근하지 않습니다.</p>
 <label><input id=consent type=checkbox ${saved?'checked':''} onchange="saveReport(this.checked)">수업 요약 저장 동의 · 해제 시 삭제</label>
 <p id=result role=status>${saved?'저장 완료':'저장 안 함'}</p></section></article>`
}
function saveReport(on){
 try{retain(localStorage,'ntac-lab:v2:'+b+':'+idx,summary(b,demo[b][idx],noMax?null:maxima[idx]),on);$('result').textContent=on?'저장 완료':'삭제 완료'}
 catch{$('result').textContent='이 브라우저에서 저장할 수 없습니다.';$('consent').checked=false}
}
const decisions={}
let userRows={}
function coach(){
 const sport=['Row','Run','Ski'][scenario],unit=scenario===1?'/km':'/500m',base=[130,300,139][scenario]+idx*2,key=b+'-'+idx+'-'+scenario
 const rows=[0,1,2].map(i=>({sport,task:b?'15s':'4min',day:i+1,actual:b||idx===2?null:base,verified:true,seconds:b?15:240,hr:158-4*i+idx,coverage:98,rpe:6}))
 if(userRows[key])rows.forEach((r,i)=>Object.assign(r,userRows[key][i]))
 const next=b?null:suggestion(rows)
 return `<article><div class=eyebrow>COACH　/　가상 비교 기록</div><h1>${names[idx]} · 페이스 검토</h1><section><div class=row>${['Row','Run','Ski'].map((x,i)=>btn(x,'scenario='+i+';render()',scenario===i)).join('')}</div>
 <p>${b?'전력 구간의 심박은 참고용입니다. 기본 페이스 변경에 사용하지 않습니다.':'같은 종목과 길이의 기본 페이스 구간만 비교합니다. 아래는 별도의 3회 훈련 예시입니다.'}</p>
 <table><thead><tr><th>훈련</th><th>실제 페이스</th><th>평균 심박</th><th>RPE</th></tr></thead><tbody>${rows.map((r,i)=>`<tr><td>${i+1}회</td><td>${r.actual?timeFmt(r.actual):'미입력'}</td><td>${r.hr??"—"}</td><td>${r.rpe??"—"}</td></tr>`).join('')}</tbody></table>${b?'':`<details class=line><summary>세 번의 훈련 기록 바꿔 보기</summary>
 <p class=help>같은 4분 과제에서 수신율 90% 이상인 기록만 입력하세요. 기록이 없으면 빈칸으로 두세요.</p>
 <form onsubmit="return editRows(event,'${key}')">
 ${rows.map((r,i)=>`<div class=line><b>${i+1}회</b><div class=row>${[['actual','페이스(초)',30,1800],['hr','평균 심박',1,255],['rpe','RPE',1,10]].map(([k,l,min,max])=>`<label style="display:grid">${l}<input name="${k}${i}" style="width:80px" type=number value="${r[k]??''}" min="${min}" max="${max}"></label>`).join('')}</div></div>`).join('')}
 <button class=line>다시 계산</button></form></details>`}</section>
 <section><h2>${next?'다음 훈련 후보':'변경 보류'}</h2><div class=big>${next?timeFmt(base)+' → '+timeFmt(next)+' '+unit:'기존 기준 유지'}</div>
 <p>${next?'비슷한 페이스에서 평균 심박이 '+(rows[0].hr-rows[2].hr)+' BPM 낮아졌습니다. 세 번 모두 RPE 6 이하였습니다.':'비교 기록이 부족하거나 보정 조건을 충족하지 않았습니다. 기존 TT를 바꾸거나 심박으로 페이스를 추정하지 않습니다.'}</p>
 ${next?`<div class="line row">${['후보로 선택','기존 유지'].map(x=>btn(x,`decide('${key}','${x}')`,decisions[key]===x)).join('')}</div>`:''}
 <p class=help>검토용 규칙 · 3회 수신율 각 90% 이상, RPE 6 이하, 심박이 연속 하락하고 총 5 BPM 이상 감소했을 때만 제안합니다. 운영 기록은 변경되지 않습니다.</p></section>
 <section><h2>NTAC 러닝 연계</h2><p>${scenario===1&&next&&decisions[key]==='후보로 선택'?'다음 러닝의 동일한 4분 기본 구간에서 '+timeFmt(next)+' /km 시험 · 이전 '+timeFmt(base)+' /km와 비교':'선택한 러닝 후보만 같은 길이와 목적의 러닝 구간에 연결합니다. 로잉·스키 기록이나 스프린트 결과는 적용하지 않습니다.'}</p><p class=help>30분 TT와 기존 러닝 과제는 그대로 유지합니다.</p></section></article>`
}
function editRows(event,key){event.preventDefault();const f=new FormData(event.target);userRows[key]=[0,1,2].map(i=>({actual:+f.get('actual'+i)||null,hr:+f.get('hr'+i)||null,rpe:+f.get('rpe'+i)||null}));delete decisions[key];render();return false}
function decide(key,v){decisions[key]=v;render()}
function render(){
 controls()
 $('tv').hidden=page>1
 $('main').innerHTML=page===2?report():page===3?coach():''
 if(page<2)draw()
 $('help').innerHTML=page===0?'재생을 누르면 가상 심박이 변합니다. 휴대폰에서는 가로로 돌려 보세요.':''
}
$('kind').onchange=e=>{b=e.target.selectedIndex;reset()}
setInterval(()=>{if(play&&page<2){if(++t>=3000)reset();else{draw();if(page===1&&phase(b,t-1).label!==phase(b,t).label)controls()}}},1000)
render()

