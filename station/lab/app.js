const $=s=>document.getElementById(s),names=['하루','제이','솔','루키','나무','유니'],bases=[148,167,126,154,177,141],maxima=[193,195,190,197,191,186]
const colors=['#afbfbb','#c2cdca','#77baff','#72e6ae','#ffb36c','#ff797d']
const btn=(label,fn,on=false)=>`<button class="${on?'on':''}" onclick="${fn}">${label}</button>`
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
let b=0,page=0,t=865,idx=0,missing=false,paused=false,noMax=false,play=false,scenario=0

function example(b,i){
 const a=[]
 for(let t=0;t<2880;t++){
  let p=phase(b,t),x=t%120,wiggle=Math.round(3*Math.sin(t/11+i)+1.5*Math.cos(t/5))
  if(p.i<0||i===2&&t>=1720&&t<1940||i===4&&t%71<3)continue
  let v=bases[i]+wiggle
  if(p.i===0&&!b)v-=p.base?((t-600)%360>310?16:0):16
  if(p.i===0&&b){
    const peak=[181,172,174,165,183,172][i]+p.rep-1
    const delta=[32,24,21,28,19,26][i]+p.rep-1
    v=x<15?peak-(14-x)*2:peak-Math.round(Math.min(1,(x-14)/61)*delta)-Math.round(Math.max(0,x-75)/8)
  }
  if(p.i===1)v+=Math.round(9*Math.sin(t/32))-4
  if(p.i===2)v+=i===4?3:12
  a[t]=v
 }
 return a
}
const demo=[0,1].map(k=>names.map((_,i)=>example(k,i)))
function reset(){t=b?815:865;play=false;missing=false;render()}
function switchPage(n){page=n;play=false;render()}
function jump(v){t=v;play=false;render()}
function controls(){
 $('nav').innerHTML=['TV 2 심박','TV 1 가이드','개인 리포트','코치 검토'].map((x,i)=>btn(x,'switchPage('+i+')',page===i)).join('')
 $('tabs').innerHTML=page<2?(b?[[240,'준비'],[728,'A 전력'],[755,'회복 중'],[815,'60초 후'],[1500,'B'],[2400,'C']]:[[240,'준비'],[653,'A 가볍게'],[865,'A 기본'],[1820,'B'],[2390,'C']]).map(([v,s])=>btn(s,'jump('+v+')',phase(b,v).label===phase(b,t).label)).join('')+
 `<div class="row right">${btn(play?'멈춤':'▶ 재생','play=!play;controls()',play)}${btn('연결 끊김','missing=!missing;render()',missing)}${btn('전체 화면','full()')}</div>`:
 `<select aria-label="회원" onchange="idx=+this.value;render()">${names.map((name,i)=>`<option value="${i}" ${idx===i?'selected':''}>${name}</option>`).join('')}</select>`+
 (page===2?btn(noMax?'최대심박 입력됨으로 보기':'최대심박 미입력 보기','noMax=!noMax;render()',noMax):'')
}
function full(){if(document.fullscreenElement)document.exitFullscreen();else if($('tv').requestFullscreen)$('tv').requestFullscreen().catch(()=>{});}
function heart(i,p,data,max){
 const v=data[t],z=zone(v,max),c=colors[z??0],pct=z==null?'':Math.floor(100*v/max)+'%'
 const d=p.measured?drop(data,p.end):null
 const status=!valid(v)?'신호 대기':p.sprint?'전력 구간':p.recovery?(p.measured?d==null?'측정 누락':'60초 변화':'회복 중'):z==null?'기준 미설정':p.base?z===3?'✓ 목표 유지':z>3?'목표 위':'목표 아래':p.label
 const value=p.measured&&valid(v)&&d!=null?(d>0?'↓ ':d<0?'↑ ':'')+Math.abs(d):valid(v)?v:'—'
 const bottom=p.measured&&d!=null&&valid(v)?data[p.end-1]+' → '+data[p.end+60]:pct
 return `<div class="card ${z===3?'glow':z===4?'live':''}" style="--z:${c}">
 <div class=spread><div class=name>${esc(names[i])}</div><div class=z>${z==null?'—':z?'Z'+z:'< Z1'}</div></div>
 <div class=num>${value}<i>${valid(v)?'BPM':''}</i></div>
 <div class=spread><div class=sub>${status}</div><div class=rate>${bottom}</div></div>
 <div class=track>${[1,2,3,4,5].map(n=>`<b class="${n<=z?'lit':''}"></b>`).join('')}</div></div>`
}
function guide(i,p){
 const l=i%3,db=['4 kg','10 kg','15 kg','4 kg','6 kg','10 kg'][i]
 let items=['개인 프로필','근력 L'+(l+1),'맨몸 L'+((i+1)%3+1)]
 if(!b&&p.i===0){
  const tt=[[255,126,128],[300,135,140],null,[278,134,135],[323,145,148],[290,129,135]][i]
  items=tt?tt.map((v,k)=>['Run','Row','Ski'][k]+'　'+timeFmt(v+(k?15:35))+'–'+timeFmt(v+(k?22:55))):['TT 미등록','개인 페이스 없음']
 }
 if(!b&&p.i===1)items=['DB 스내치　'+db,'버피　'+['스텝백','일반','점프'][(i+1)%3]]
 if(!b&&p.i===2)items=['RPE '+(l===0?5:6),'첫 라운드 기록 유지']
 if(b&&p.i===1)items=[['견갑 당기기 8회','누워 무릎 당기기 6회','링 로우 4회','데드버그 15초'],['작은 스윙 8회','매달려 무릎 당기기 6회','밴드 풀업 4회','턱 할로우 15초'],['비트 스윙 8회','매달려 무릎 당기기 6회','반동 없이 풀업 4회','할로우 15초']][(i+1)%3]
 if(b&&p.i===2)items=['버피', ['인클라인','스텝백','일반'][(i+1)%3]]
 return `<div class=card style="--z:#a5dda1"><div class=spread><div class=name>${esc(names[i])}</div><span class=z>0${i+1}</span></div>${items.map(x=>`<div class=sub>${x}</div>`).join('')}</div>`
}
function draw(){
 const p=phase(b,t),title=plans[b].name,active=page===0
 const badge=active?(p.base?'Z3　·　70–79%':p.measured?'운동 종료 → 60초 후':p.label):!b&&p.i===0?'기본 페이스':p.i<1?'개인 프로필':'나의 동작'
 $('screen').innerHTML=`<div class=canvas>
 <div class=spread><div><div class=club><b>NOLTO</b>　 /　 W01　 /　TV ${active?2:1}　 /　${active?'HEART RATE':'TRAINING GUIDE'}</div><div class=title>${title}　<span class=lime>${p.i<0?p.block:'Block '+p.block}</span></div></div>
 <div class=row><span class=pill>${active&&p.i===0?(b?'반복 '+(p.rep+1)+' / 6':p.label):''}</span><div class=badge>${badge}</div></div></div>
 <div class=grid>${names.map((n,i)=>active?heart(i,p,missing&&i===2?[]:demo[b][i],maxima[i]):guide(i,p)).join('')}</div>
 <div class="spread foot"><div class=row>${active?colors.slice(1).map((c,i)=>`<span style="color:${c}"><i class=dot></i>Z${i+1}</span>`).join(''):!b&&p.i===0?'Run /km　 ·　 Row, Ski /500m':plans[b].sub}</div>
 <span>${active&&p.measured?'↓ 감소　 ↑ 증가　 ·　 색상은 현재 심박 영역':active?'개인 최대심박 기준':'개인별 가이드'}</span><span>가상 회원 · 테스트</span></div></div>`
}
