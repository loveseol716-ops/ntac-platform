const $=s=>document.getElementById(s),names=['하루','제이','솔','루키','나무','유니'],bases=[148,167,126,154,177,141],maxima=[193,195,190,197,191,186]
const colors=['#afbfbb','#c2cdca','#77baff','#72e6ae','#ffb36c','#ff797d']
const btn=(label,fn,on=false)=>`<button class="${on?'on':''}" onclick="${fn}">${label}</button>`
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
let b=0,page=0,t=865,idx=0,missing=false,paused=false,noMax=false,play=false,scenario=0

function example(b,i,previous=false){
 const samples=[],shift=previous?1.3:0
 for(let t=0;t<3000;t++){
   if(i===2&&t>1560&&t<1980||i===4&&t%73<3)continue
   const w=t/60,x=t+i*7,drift=Math.sin(x/51+shift)*4+Math.cos(x/10)*2+Math.sin(x/3)*1.4
   const v=w<9?91+5.2*w+5*Math.sin(x/30):
      b?155+17*Math.sin(x/21+shift)+7*Math.sin(x/70)+5*Math.cos(x/14)+3*Math.sin(x/155):
      147+7*Math.sin(x/57+shift)+5*Math.sin(x/135)+4*Math.cos(x/30)
   samples[t]=Math.min(maxima[i]-1,Math.round(v+drift+[0,6,-12,8,12,-5][i]+(previous?b?-3:3:0)))
 }
 return samples
}
const demo=[0,1].map(k=>names.map((_,i)=>example(k,i)))
function reset(){t=b?682:865;play=false;missing=false;render()}
function switchPage(n){page=n;play=false;render()}
function jump(v){t=v;play=false;render()}
function controls(){
 $('nav').innerHTML=['TV 2 심박','TV 1 가이드','개인 리포트','코치 검토'].map((x,i)=>btn(x,'switchPage('+i+')',page===i)).join('')
 $('tabs').innerHTML=page<2?(page===1?[[240,'준비'],[865,'A'],[1820,'B'],[2390,'C']].map(([v,s])=>btn(s,'jump('+v+')',phase(b,v).i===phase(b,t).i)).join(''):'')+
 `<div class="row right">${btn(play?'멈춤':'▶ 재생','play=!play;controls()',play)}${btn('연결 끊김','missing=!missing;render()',missing)}${btn('전체 화면','full()')}</div>`:
 `<select aria-label="회원" onchange="idx=+this.value;render()">${names.map((name,i)=>`<option value="${i}" ${idx===i?'selected':''}>${name}</option>`).join('')}</select>`+
 (page===2?btn(noMax?'최대심박 입력됨으로 보기':'최대심박 미입력 보기','noMax=!noMax;render()',noMax):'')
}
function full(){if(document.fullscreenElement)document.exitFullscreen();else if($('tv').requestFullscreen)$('tv').requestFullscreen().catch(()=>{});}
function heart(i,v,max){
 const z=zone(v,max),color=z==null?'#879892':colors[z]
 const pct=z==null?'':Math.floor(100*v/max)+'%'
 return `<div class="card pulseCard" style="--z:${color}">
 <div class=spread><div class=name>${esc(names[i])}</div><span class=zone>${z==null?'—':z?'Z'+z:'&lt; Z1'}</span></div>
 <div class=spread><div class=num>${valid(v)?v:'—'}<i>BPM</i></div><span class="rate ${z==null?'smallRate':''}">${pct||(valid(v)?'기준 미설정':'신호 대기')}</span></div>
 <div class=track>${[1,2,3,4,5].map(n=>`<b class="${n<=z?'lit':''}"></b>`).join('')}</div></div>`
}
function pulseScreen(title,cards,preview=false){
 return `<div class=canvas><div class=spread><div><div class=club><b>NOLTO</b>　 /　 W01　 /　 HEART RATE</div><div class=title>${title}</div></div>
 <div class="row legend">${colors.slice(1).map((c,i)=>`<span style="color:${c}"><i class=dot></i>Z${i+1}</span>`).join('')}</div></div>
 <div class=grid>${cards.join('')}</div><div class="spread foot"><span>개인 최대심박 기준</span><span>${preview?'가상 회원 · 미리보기':'NTAC　 /　 TV 2'}</span></div></div>`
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
 const title=plans[b].name
 if(page===0){
   $('screen').innerHTML=pulseScreen(title,names.map((_,i)=>heart(i,missing&&i===2?null:demo[b][i][t],maxima[i])),true)
   return
 }
 const p=phase(b,t)
 $('screen').innerHTML=`<div class=canvas><div class=spread><div class=title>${title}</div><span class=badge>${p.i<0?p.block:'Block '+p.block}</span></div>
 <div class=grid>${names.map((_,i)=>guide(i,p)).join('')}</div><div class="spread foot"><span>${!b&&p.i===0?'Run /km　 ·　 Row, Ski /500m':plans[b].sub}</span><span>개인별 가이드 · 예시</span></div></div>`
}
