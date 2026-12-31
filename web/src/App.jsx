import {useState} from 'react'
import RunningHub from './RunningHub.jsx'
import './App.css'

import RunTrainerPage from './runTrainer/RunTrainerPage.jsx'
import RunningPaceSection from './RunningPaceSection.jsx'
import ProfileEditSection from './ProfileEditSection.jsx'
import PasswordChangeSection from './PasswordChangeSection.jsx'
import BodyFitScoreSection from './BodyFitScoreSection.jsx'
import CommunityPage from './pages/CommunityPage.jsx'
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

function loadMemberSettings(profile) {
  return {
    membership:
      profile?.membership ||
      'NTAC RUN',

    membershipStatus:
      profile?.membership_status ||
      'active',

    coachCare:
      Boolean(profile?.coach_care),

    coach:
      profile?.coach_name ||
      '미배정',

    paidUntil:
      profile?.paid_until || null,

    trialStartedAt:
      profile?.trial_started_at || null,

    trialEndsAt:
      profile?.trial_ends_at || null,

    accessOverrideUntil:
      profile?.access_override_until ||
      null,
  }
}
function MyPage({ member, settings, profile }) {
  const [section, setSection] = useState('overview')
  return <section className="sub-page simple-my">
    <div className="page-heading"><h2>나의 기록</h2><span>{member.name}님의 훈련과 계정 설정</span></div>
    <nav className="sub-tabs" aria-label="나의 기록 메뉴">{[['overview','요약'],['records','체성분'],['sharing','러닝 설정'],['settings','계정 설정']].map(([id,label])=><button key={id} className={section===id?'selected':''} onClick={()=>setSection(id)}>{label}</button>)}</nav>
    {section==='overview'&&<div className="my-card-stack">
      <BodyFitScoreSection memberId={member.id} mode="summary"/>
    </div>}
    {section==='sharing'&&<RunningHub profile={profile} mode="settings"/>}
    {section==='records'&&<BodyFitScoreSection memberId={member.id} mode="records"/>}
    {section==='settings'&&<div className="my-card-stack"><RunningPaceSection memberId={member.id}/><ProfileEditSection/><PasswordChangeSection/></div>}
  </section>
}

function App({profile}) {
  const [activeTab,setActiveTab]=useState('home')
  const [session,select]=useState(null)
  const [community,show]=useState('board')
  const member=createCurrentMember(profile)
  const settings={...loadMemberSettings(profile),membership:'NTAC'}
  const [logDraft,setLogDraft]=useState(null)
 const [initialDay,setDay]=useState(null)
  const navigate=(id,day)=>{setDay(day||null);setActiveTab(id);window.scrollTo(0,0)}
  if(session)return <RunTrainerPage member={member} session={session} onLog={d=>{setLogDraft(d);select(null)}} programKey={session.runTrainerKey}
    calendarEventId={session.eventId} workoutDate={session.date} onClose={()=>select(null)}/>
  return <div className="app ntac-run-app">
    <header className="header"><div><p className="brand-caption">NOLTO TRAINING</p><h1>NTAC</h1></div>
      <button className="profile-button" aria-label="내 프로필" onClick={()=>navigate('my')}>{member.initials}</button></header>
    <main className="member-view" key={activeTab}>
      {activeTab==='my'?<MyPage member={member} profile={profile} settings={settings}/>:
       activeTab==='community'?<div className="sub-page">
        <nav className="sub-tabs" aria-label="커뮤니티 메뉴">{[['board','리더보드'],['events','커뮤니티 세션']].map(([id,name])=>
        <button key={id} className={community===id?'selected':''} onClick={()=>show(id)}>{name}</button>)}</nav>
        {community==='board'?<RunningHub profile={profile} mode="board"/>:<CommunityPage settings={settings} access={{community:true}}/>}
       </div>:<RunningHub profile={profile} mode={activeTab} initialDay={initialDay} logDraft={logDraft} clearDraft={()=>setLogDraft(null)} navigate={navigate} start={x=>{setDay(x.date);select(x);window.scrollTo(0,0)}}/>}
    </main>
    <nav className="bottom-nav" aria-label="회원 메뉴">
      {[
        ['home','홈','M3 10 12 3l9 7 M5 9v12h5v-7h4v7h5V9'],
        ['training','러닝 트레이닝','M15 3a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0 M4 10l4-4 5 1 4 4h4 M13 7l-3 7 6 2 2 5 M10 14l-3 5H2'],
        ['stats','러닝 통계','M4 20V11 M11 20V4 M18 20v-7'],
        ['community','커뮤니티','M4 4h16v12H9l-5 4z M8 8h8 M8 12h5'],
        ['my','마이','M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M4 21v-2a8 8 0 0 1 16 0v2'],
      ].map(([id,label,path])=><button key={id} className={activeTab===id?'active':''} aria-current={activeTab===id?'page':undefined} onClick={()=>navigate(id)}><svg className="member-nav-icon" viewBox="0 0 24 24" aria-hidden="true"><path d={path}/></svg><span>{label}</span></button>)}
    </nav>
  </div>
}
export default App
