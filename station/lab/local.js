const token=location.hash.slice(1)
history.replaceState(null,'','/')
let session=null,started=null,people={},timer=null,lastFrame=0,ids=[]
const tv=$('tv')
$('nav').innerHTML=btn('수업 시작','begin()')+btn('종료','stopSession()')+btn('전체 화면','full()')
$('help').textContent='수신기 명단과 연결됩니다. 1주차 수업을 선택한 뒤 시작하세요. 개인 최대심박을 입력하지 않으면 BPM만 표시합니다. 기록은 메모리에서 종료 시 삭제됩니다.'
function full(){tv.requestFullscreen?.()}
function begin(){if(!session||started!=null)return;started=Date.now();$('kind').disabled=true}
function stopSession(){
 started=null;people={};ids=[];tv.hidden=true;$('screen').replaceChildren();$('kind').disabled=false;$('tabs').replaceChildren()
}
function settings(){
 $('tabs').innerHTML=ids.map((id,i)=>`<label>${esc(names[i])} <input type=number style="width:100px" min=1 max=255 placeholder="최대 BPM" value="${people[id].max??''}" onchange="setMax(${i},+this.value)"></label>`).join('')
}
function setMax(i,v){if(ids[i])people[ids[i]].max=valid(v)?v:null}
function display(frame){
 const members=frame.members||[]
 if(session!==frame.session){stopSession();session=frame.session}
 if(!session){$('tabs').textContent='참여 수업 대기';return}
 const next=members.map(m=>m.id)
 const changed=next.join()!==ids.join()
 ids=next
 for(const k in people)if(!ids.includes(k))delete people[k]
 names.length=0
 for(const m of members){
  people[m.id]??={max:null}
  names.push(m.name)
 }
 if(changed)settings()
 if(started==null)return
 b=+$('kind').value;t=Math.floor((Date.now()-started)/1000)
 if(t>=3000||t<0){stopSession();return}
 if(!ids.length){tv.hidden=true;$('screen').replaceChildren();return}
 $('screen').innerHTML=pulseScreen(plans[b].name,members.map((m,i)=>heart(i,m.bpm,people[m.id].max)))
 tv.hidden=false
}
async function refresh(){
 try{
  const r=await fetch('/frame',{headers:{'X-Station':token},cache:'no-store',signal:AbortSignal.timeout(1700)})
  if(!r.ok)throw Error()
  const data=await r.json()
  lastFrame=Date.now()
  display(data)
 }catch{display({})}
 timer=setTimeout(refresh,450)
}
setInterval(()=>{if(Date.now()-lastFrame>2600)display({})},500)
refresh()
