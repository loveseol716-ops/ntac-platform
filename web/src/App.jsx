import {useState} from 'react'
import RunningHub from './RunningHub.jsx'
import './App.css'
import NtacArcade from './NtacArcade.jsx'

import RunTrainerPage from './runTrainer/RunTrainerPage.jsx'
function createCurrentMember(profile) {
  const name =
    profile?.full_name?.trim() ||
    profile?.email?.split('@')[0] ||
    'NTAC 멤버'

  const compactName =
    name.replace(/\s/g, '')

  return {
    id: profile?.id || '',
    name,

    initials:
      compactName
        .slice(0, 2)
        .toUpperCase() || 'NT',

    membership:
      profile?.membership ||
      'NTAC RUN',
  }
}

function App({profile}) {
  const [intensity,setIntensity]=useState({})
  const [activeTab,setActiveTab]=useState(()=>new URLSearchParams(location.search).has('garmin')?'my':'home')
  const [session,select]=useState(null)
  const member=createCurrentMember(profile)
 const [initialDay,setDay]=useState(null)
  const navigate=(id,day)=>{setDay(day||null);setActiveTab(id);window.scrollTo(0,0)}
  if(session)return <RunTrainerPage member={member} session={session} programKey={session.runTrainerKey}
    calendarEventId={session.eventId} workoutDate={session.date} onClose={()=>select(null)}/>
  return <div className="app ntac-run-app">
    <header className="header"><div><p className="brand-caption">NOLTO TRAINING</p><h1>NTAC</h1></div>
      <button className="profile-button" aria-label="마이" onClick={()=>navigate('my')}>{member.initials}</button></header>
    <main className="member-view" key={activeTab}>
      {activeTab==='board'?<NtacArcade navigate={navigate}/>:<RunningHub profile={profile} intensity={intensity} setIntensity={setIntensity} mode={activeTab==='my'?'settings':activeTab} initialDay={initialDay} navigate={navigate} start={x=>{setDay(x.date);select(x);window.scrollTo(0,0)}}/>}
    </main>
    <nav className="bottom-nav arcadeNav" aria-label="회원 메뉴">
      {[
        ['home','홈','M3 10 12 3l9 7 M5 9v12h5v-7h4v7h5V9'],
        ['training','러닝 트레이닝','M15 3a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0 M4 10l4-4 5 1 4 4h4 M13 7l-3 7 6 2 2 5 M10 14l-3 5H2'],
        ['stats','러닝 통계','M4 20V11 M11 20V4 M18 20v-7'],
        ['board','리더보드','M7 3h10v6a5 5 0 0 1-10 0V3 M7 5H3v2a5 5 0 0 0 5 5 M17 5h4v2a5 5 0 0 1-5 5 M12 14v5 M7 21h10 M9 19h6'],
        ['my','마이','M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M4 21v-2a8 8 0 0 1 16 0v2'],
      ].map(([id,label,path])=><button key={id} className={activeTab===id?'active':''} aria-current={activeTab===id?'page':undefined} onClick={()=>navigate(id)}><svg className="member-nav-icon" viewBox="0 0 24 24" aria-hidden="true"><path d={path}/></svg><span>{label}</span></button>)}
    </nav>
  </div>
}
export default App
