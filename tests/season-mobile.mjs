import {webkit,devices} from 'playwright'
import {createServer} from 'vite'
import {writeFileSync} from 'node:fs'
const item={title:'Gentle Strength',name:'Back to Basics',description:'ATHLETE  /  W01  /  Back to Basics\n\nWARM-UP  /  10:00\nHip hinge • Bracing • Deadlift build-up\n\nA  /  16:00\nEvery 4:00 × 4\n6 Deadlifts\n\nB  /  12:00\nRing Row\n\nC  /  08:00\nAMRAP 8\nScore • Total reps\nLoad • KB 24/16 kg',ops:'Coach notes',at:[10,27,40],scales:[{block:'A',kind:'s',label:'데드',v:['15/10','30/20','40/30']},{block:'C',kind:'s',label:'KB',v:['8/8','16/12','24/16']}],movements:[{label:'Deadlift',exercise_id:'deadlift',record_use:'strength_estimate',training_type:'strength',sets:Array(4).fill({reps:6,rir:3})}]}
const weeks=Array.from({length:12},(_,i)=>({ws:new Date(Date.UTC(2027,0,4+i*7)).toISOString().slice(0,10),queued:i===0,rev:1,items:['Gentle Strength','Bomb Strength','Gentle Sweat','Bomb Sweat'].map((title,j)=>({...item,title,class_type_id:String(j)}))}))
writeFileSync('mobile.html','<meta name="viewport" content="width=device-width,initial-scale=1"><div id="root"></div><script type="module" src="/src/mobile.jsx"></script>')
writeFileSync('src/mobile.jsx',`import React from "react"
import {createRoot} from "react-dom/client"
import ProfileDialog from "./ProfileDialog.jsx"
import "./index.css"
import "./management/Management.css"
import "./App.css"
import "./groups/Groups.css"
import {SeasonDesk,LevelSettings,FirstClassSetup} from "./groups/Season01.jsx"
import "./Product.css"
import "./Dark.css"
import "./Member.css"
createRoot(document.getElementById('root')).render(location.search==="?profile"?<ProfileDialog targetId="demo" showGroupSettings onClose={()=>{}}/>:<div className="app ntac-run-app" style={{padding:0}}><div className="groups" style={{width:"calc(100vw - 32px)",margin:"auto"}}><FirstClassSetup active={!location.search}><div className="nt-personal"><LevelSettings labels={["데드"]}/></div><SeasonDesk/></FirstClassSetup></div></div>)`)
const server=await createServer({configFile:false,esbuild:{jsx:'automatic'},plugins:[{name:'fixture',enforce:'pre',load(id){if(id.endsWith('/lib/supabase.js'))return 'export const supabase={from:()=>({select(){return this},eq(){return this},single:async()=>({data:{id:"demo",full_name:"Test",role:"member"}})}),rpc:async (n,{settings,lift_id,kg,records,action,edits}={})=>{if(n==="nolto_season"&&action==="edit"){window.savedDraft=edits;return {data:{saved:true}}}if(n==="nolto_season"&&action==="approve")throw Error("Unexpected approval");if(n==="nolto_pace_check")return {data:[{machine:"SkiErg",source:"steady",seconds:155,count:0}]};if(n==="nolto_save_my_max"){if(lift_id!=="back_squat"||kg!==112.5)throw new Error("wrong max");return {data:{updated:1}}}if(n==="nolto_save_tt"){if(records.find(r=>r.machine==="RowErg")?.seconds!==115||records.find(r=>r.machine==="트레드밀")?.seconds!==260)throw Error("TT mismatch");return {data:{running:260,best:{},maxes:{},paces:records}}}if(n==="group_bootstrap")return {data:{member:{user_id:"demo"}}};if(n==="group_my_sweat_paces")return {data:[]};if(n==="nolto_my_benchmarks")return {data:window.empty?{best:{},maxes:{},paces:[]}:{running:255,best:{back_squat:{estimate:116.7,lift_date:"2026-12-30"}},maxes:{deadlift:{weight:135,basis:"estimated",lift_date:"2026-12-30"}},paces:[{machine:"트레드밀",source:"tt",seconds:270},{machine:"RowErg",source:"tt",seconds:120},{machine:"BikeErg",source:"questionnaire",seconds:131}]}};if(n==="nolto_profile"){if(settings){if(window.failSave)return {error:{message:"failed"}};localStorage.setItem("level",JSON.stringify({...settings,configured:true,overrides:settings.overrides||{}}))}return {data:JSON.parse(localStorage.getItem("level"))||{configured:false,strength:1,gym:1,ref:"both",overrides:{}}}}return {data:'+JSON.stringify({weeks,canApprove:true,inventory:{"db":[4,6,8,10,12.5,15,17.5,20,22.5,27.5,30],"kb":[8,12,16,20,24,32]}})+'}}}'}}]})
await server.listen()
const browser=await webkit.launch()
try{
 const p=await browser.newPage({...devices['iPhone 13']})
 p.on('pageerror',e=>console.log('QA error',e.message))
 await p.goto(server.resolvedUrls.local[0]+'mobile.html')
 p.setDefaultTimeout(9000)
 const problems=new Set()
 async function inspect(state){
 for(const width of [375,390,430]){
 await p.setViewportSize({width,height:844})
 const result=await p.evaluate(()=>{
 const rgb=c=>c.match(/[\d.]+/g)?.map(Number)||[]
 const lum=a=>.05+a.slice(0,3).reduce((v,x,i)=>v+[.2126,.7152,.0722][i]*(x<11?x/3294.6:((x/255+.055)/1.055)**2.4),0)
 const issues=[]
 for(const el of document.querySelectorAll('.ns-scroll')){
 if(el.scrollWidth>el.clientWidth+1)issues.push('horizontal TV scroll')
 }
 for(const e of document.querySelectorAll('.ns,.ns *,.bm,.bm *,.bm-tabs button')){
 if(!e.getClientRects().length)continue
 const s=getComputedStyle(e),id=e.className||e.tagName+' '+e.textContent.slice(0,9)
 let b=e
 while(b&&rgb(getComputedStyle(b).backgroundColor)[3]===0)b=b.parentElement
 if(!b)continue
 const bg=lum(rgb(getComputedStyle(b).backgroundColor)),fg=lum(rgb(s.color)),ratio=Math.max(bg/fg,fg/bg)
 if(bg>.82)issues.push('light '+id)
 if((e.matches('input,select,textarea')||[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))&&ratio<4.5)issues.push('contrast '+id+' '+ratio.toFixed(1))
 if(e.getBoundingClientRect().right>innerWidth+1)issues.push('overflow '+id)
 if(e.matches('textarea,select,input:not([type=checkbox])')&&parseFloat(s.fontSize)<16)issues.push('zoom '+e.tagName)
 }
 return [...new Set(issues)]
 })
 result.forEach(v=>problems.add(state+' '+v))
 }
 }
 await p.waitForSelector('.nt-choices')
 const choose=async i=>p.locator('.nt-choices button').nth(i).click()
 if(await p.locator('.nt-choices [aria-pressed=true]').count())throw Error('preselected')
 await inspect('barbell')
 await choose(1)
 await inspect('gym')
 await choose(0)
 await inspect('load')
 await choose(2)
 await inspect('review')
 await p.locator('.nt-previous').click()
 await choose(1)
 await p.evaluate(()=>window.failSave=true)
 await p.locator('.nt-intro .nt-save').click()
 await p.waitForSelector('.nt-intro [role=alert]')
 await p.evaluate(()=>window.failSave=false)
 await p.locator('.nt-intro .nt-save').click()
 await p.waitForSelector('.aw')
 const saved=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('level')))
 const initial=await saved()
 if(initial.strength!==2||initial.gym!==1||initial.ref!=='male')throw Error('wrong answers')
 await p.reload()
 await p.waitForSelector('.aw')
 await p.locator('.nt-personal summary').first().click()
 await p.locator('.nt-q button').first().click()
 await p.locator('.nt-personal .nt-save').click()
 await p.waitForSelector('.nt-personal [role=status]')
 if((await saved()).strength!==1)throw Error('edit not saved')
 await p.reload()
 await p.waitForSelector('.aw')
 await inspect('athlete')
 await p.locator('.nd-tabs button').last().click()
 await inspect('sweat')
 await p.locator('.nd-tabs button').first().click()
 await p.locator('summary').first().click()
 await p.locator('details').evaluateAll(list=>list.forEach(d=>d.open=true))
 await p.locator('.nt-q button').first().click()
 await p.getByText('코치 메모',{exact:true}).click()
 await inspect('coach-level')
 await p.getByText('TV 미리보기',{exact:true}).click()
 await inspect('tv')
 await p.getByText('수업·TV 함께 수정',{exact:true}).click()
 await p.locator('details').evaluateAll(list=>list.forEach(d=>d.open=true))
 await inspect('editor')
 await p.getByLabel('A 운동표').fill('Every 4:00 × 3\n5 Bench Presses')
 await p.getByText('TV 1 · Bench Press · 3세트 · 5/5/5회',{exact:true}).waitFor()
 await p.locator('.we-nav').getByText('C',{exact:true}).click()
 await p.getByLabel('C 운동표').fill('AMRAP 8\nLoad • KB 28/20 kg')
 if(await p.getByLabel('KB L3').inputValue()!=='24/20'||await p.getByLabel('KB L2').inputValue()!=='16/16'||await p.getByLabel('KB L1').inputValue()!=='8/8')throw Error('load link')
 await p.getByLabel('KB L3').fill('30/24')
 if(await p.getByLabel('KB L1').inputValue()!=='12/12'||await p.getByLabel('KB L2').inputValue()!=='20/16')throw Error('ratio')
 await p.getByLabel('KB L2').fill('20/12')
 await p.getByLabel('KB L3').fill('28/20')
 if(await p.getByLabel('KB L2').inputValue()!=='20/12')throw Error('manual override')
 await p.getByText('기존 비율로 다시 계산',{exact:true}).click()
 if(await p.getByLabel('KB L2').inputValue()!=='16/16')throw Error('restore')
 await inspect('load-link')
 await p.getByText('변경 내용 확인',{exact:true}).click()
 await p.locator('.we-review').waitFor()
 await inspect('review')
 await p.getByText('수업·TV 초안 저장',{exact:true}).click()
 await p.locator('.we-edit').waitFor()
 const draft=await p.evaluate(()=>window.savedDraft)
 if(!draft[0].reviewed||draft[0].movements[0].exercise_id!=='bench_press'||draft[0].scales[1].v.join(',')!=='8/8,16/16,24/20'||!draft[0].description.includes('KB 24/20 kg')||draft[0].scales.some(row=>'_basis' in row||'_manual' in row)||draft[1].scales)throw Error('bad weekly payload')
 await p.getByText('주간 승인 검토',{exact:true}).click()
 if(await p.locator('.we-approval details').count()!==4)throw Error('missing approval preview')
 await p.locator('.we-approval summary').first().click()
 await inspect('weekly-approval')
 await p.evaluate(()=>localStorage.removeItem('level'))
 await p.goto(server.resolvedUrls.local[0]+'mobile.html?inactive')
 await p.waitForSelector('.aw')
 await p.goto(server.resolvedUrls.local[0]+'mobile.html?profile')
 await p.waitForSelector('.bm')
 const records=await p.locator('.bm').innerText()
 for(const v of ['116.7 kg','추정 1RM','4:15 /km','2:00 /500m','8:00'])if(!records.includes(v))throw Error('missing '+v)
 await inspect('profile')
 await p.getByText('1RM 입력·수정',{exact:true}).click()
 await p.locator('.bm-edit select').first().selectOption('back_squat')
 await p.locator('.bm-edit input[type=number]').fill('112.5')
 await p.getByText('1RM 저장',{exact:true}).click()
 await p.getByText('112.5 kg',{exact:true}).waitFor()
 await p.getByText('직접 입력 1RM',{exact:true}).waitFor()
 await p.getByText('TT 입력·수정',{exact:true}).click()
 if(records.includes("트레드밀")||records.includes("4:30 /km"))throw Error("duplicate TT")
 const run=p.getByLabel('러닝 기준 TT')
 if(await run.inputValue()!=="4:15")throw Error("wrong default")
 await run.fill("4:20")
 await p.getByLabel('RowErg 기준 TT').fill('1:55')
 await p.getByText('TT 기록 저장',{exact:true}).click()
 await p.getByText('1:55 /500m',{exact:true}).waitFor()
 await p.getByText('4:20 /km',{exact:true}).waitFor()
 await inspect('entry')
 await p.getByRole('button',{name:'프로필 설정',exact:true}).click()
 if(await p.getByText('젠틀 스웻 페이스 기록').count())throw Error('duplicate pace form')
 await p.evaluate(()=>window.empty=true)
 await p.getByRole('button',{name:'운동 기록',exact:true}).click()
 await p.waitForSelector('.bm p')
 await inspect('empty')
 if(await p.locator('.pace-options button').count() || records.includes('보정') || records.includes('2:11 /1000m'))throw Error('unexpected survey')
 await p.getByText('TT 입력·수정',{exact:true}).click()
 await p.getByLabel('에르그 입력 방식').selectOption('total')
 await p.getByLabel('RowErg 기준 TT').fill('7:40')
 await p.getByLabel('러닝 기준 TT').fill('4:20')
 await p.getByText('TT 기록 저장',{exact:true}).click()
 await p.getByText('1:55 /500m',{exact:true}).waitFor()
 await inspect('manual')
 console.log('QA results',JSON.stringify([...problems]))
 if(problems.size)process.exitCode=1
}finally{await browser.close();await server.close()}
