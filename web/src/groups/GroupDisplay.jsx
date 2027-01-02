import { sections } from "./weekEdit.js";
import { tvStage, tvView } from "./tvStage.js";
import { PaceTargets } from "./SweatPace.jsx";
import { useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  classTime,
  levels,
  movementLabel,
  loadLabel,
  sourceLabels,
  prescriptionText,
} from "./model.js";
import "./Groups.css";
// A TV does not reuse an administrator's authentication session.
const client = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  {
    auth: {
      persistSession: false,
      storageKey: "ntac-tv-readonly",
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  },
);
import {scaleLabel, scaleValue} from "./seasonEnglish.js";
function Reminder({ reminder }) {
  if (!(reminder?.pending_count > 0)) return null;
  return <div role="alert" style={{position:"fixed",bottom:0,left:0,right:0,zIndex:9,background:"#ffdf75",color:"#10251c",fontSize:"3.2vh",fontWeight:800,textAlign:"center",lineHeight:"8vh"}}>
    운동 기록 미입력 {reminder.pending_count}명 · {reminder.phase==="closing"?"수업 종료 5분 전 · 기록을 입력해 주세요":"다음 수업 시작 전까지 입력해 주세요"}
  </div>;
}

function BlockGuide({ plan, stage, reminder, now }) {
  const part = sections(plan.description || "").find(p=>p.key===stage);
  const lines = (part?.body || "").split("\n").filter(l=>l.trim() && !/^Load\s*•/i.test(l));
  const offset = Math.floor(now/8000) % Math.max(1, Math.ceil(lines.length/4)) * 4;
  const visible = lines.slice(offset,offset+4);
  const size = Math.min(5.6, 88 / Math.max(1,...visible.map(l=>l.length)) * 1.65);
  return <main style={{background:"#0b1114",color:"#eff4e9",height:"100vh",boxSizing:"border-box",padding:"5vh 5vw",fontFamily:"system-ui"}}>
    <div style={{fontSize:"2.2vw",color:"#a7d6c3",fontWeight:700}}>{plan.name}　/　{plan.pin && plan.pin!=="auto"?"MANUAL":"AUTO"}</div>
    <div style={{fontSize:"4vw",fontWeight:850,color:"#d8f589",margin:"3vh 0"}}>{part?.header || stage}</div>
    <section style={{background:"#103c32",borderRadius:"1.4vw",padding:"3vh 3vw",display:"grid",gap:"2vh"}}>
      {visible.length ? visible.map((line,i)=><div key={i} style={{fontWeight:700,fontSize:"min(9vh,"+size+"vw)",lineHeight:1.2}}>{line}</div>) : <div style={{fontSize:"3vw"}}>코치의 안내를 확인하세요</div>}
    </section>
    <Reminder reminder={reminder}/>
  </main>;
}

function campaignOpen(data, now, error) {
  return !!data?.break_until27 && !error && data.breakDeadline > now &&
    (!data.class && data.kind === 'results' ? !data.heart_rates?.length : true) &&
    data.record_reminder?.phase !== 'closing' && !data.reminderError;
}

function BreakScreen({ src, heart, pending, onFail }) {
  return <main style={{position:"fixed",inset:0,background:"#061616",display:"flex",flexDirection:"column",height:"100vh",width:"100%",overflow:"hidden"}}>
    <img src={src} onError={onFail} alt={heart?"몸도 예뻐지고 싶고, 운동도 잘하고 싶다면? 놀토 수업에 러닝을 더해요.":"주 2회 목표를 모두 채우면 수행률 공동 1위! 앱에서 NTAC 챌린지 무료 참여 신청하기"}
      style={{width:"100%",height:pending>0?"90%":"100%",objectFit:"contain",display:"block"}}/>
    {pending>0&&<div role="alert" style={{height:"10%",display:"grid",placeItems:"center",background:"#ffdf75",color:"#10251c",fontSize:"4vh",fontWeight:800}}>
      운동 기록 미입력 {pending}명 · 다음 수업 시작 전까지 입력해 주세요
    </div>}
  </main>
}
export default function GroupDisplay({ token }) {
  const [poster,setPoster]=useState(null)
  useEffect(()=>{
    let live=true, retry
    const controller=new AbortController()
    const fetchPoster=async()=>{
      try{
        const {data,error}=await client.rpc("ntac_tv_art27",{display_token:token}).abortSignal(controller.signal)
        if(!live||(!data&&!error))return
        if(error||!data?.startsWith("data:image/webp;base64,"))throw new Error()
        setPoster({token,src:data})
      }catch{if(live)retry=setTimeout(fetchPoster,60000)}
    }
    fetchPoster()
    return ()=>{live=false;clearTimeout(retry);controller.abort()}
  },[token])
  const [data, setData] = useState(null),
    [error, setError] = useState(""),
    [updated, setUpdated] = useState(null),
    [page, setPage] = useState(0),
    [now, setNow] = useState(Date.now());
  useEffect(() => {
    let live = true,
      timer,
      request,
      lastSuccess = 0;
    const poll = async () => {
      const sentAt=Date.now();
      const controller = new AbortController();
      request = controller;
      const timeout = setTimeout(() => controller.abort(), 8000);
      try {
        const { data, error } = await client
          .rpc("nolto_display", { display_token: token })
          .abortSignal(controller.signal);
        if (error) throw error;
        const { data: recordReminder, error: reminderError } = await client.rpc(
          "group_record_reminder",
          { display_token: token },
        ).abortSignal(controller.signal);
        if (live) {
          const gapMs=Date.parse(data.break_until27)-Date.parse(data.updated_at)
          setData({ ...data, record_reminder: recordReminder, reminderError, serverOffset: Date.parse(data.updated_at)-sentAt, breakDeadline: sentAt+gapMs });
          const received = Date.now();
          lastSuccess = received;
          setUpdated(received);
          setError("");
        }
      } catch (e) {
        if (live) {
          setError(e.message || "연결을 확인하고 있어요.");
          if (e.code === "P0001" || Date.now() - lastSuccess > 15000) {
            setData(null);
            setUpdated(null);
          }
        }
      } finally {
        clearTimeout(timeout);
        if (live) timer = setTimeout(poll, 2000);
      }
    };
    poll();
    return () => {
      live = false;
      clearTimeout(timer);
      request?.abort();
    };
  }, [token]);
  useEffect(() => {
    const timer = setInterval(() => {
      setPage((p) => p + 1);
    }, 8000);
    const clock = setInterval(() => setNow(Date.now()), 1000);
    return () => { clearInterval(timer); clearInterval(clock); };
  }, []);
  const c = data?.class,
    heartScreen = data?.kind === "results",
    weightMovements = c?.movements.filter((movement) => movement.kind === "weight") || [],
    rotateWeights = !heartScreen && !c?.has_pace_targets && weightMovements.length === 2,
    movementIndex = rotateWeights
      ? Math.floor(Math.max(0, now - Date.parse(c.starts_at)) / 10000) % weightMovements.length
      : data?.movement_index ?? 0,
    m = rotateWeights
      ? weightMovements[movementIndex]
      : c?.movements.find((movement) => movement.id === data.movement_id) || c?.movements[0],
    movementCount = rotateWeights ? weightMovements.length : c?.movements.length,
    allRows = (heartScreen ? data?.heart_rates : data?.participants) || [],
    rows = !heartScreen && c?.has_pace_targets ? allRows.map(p=>({...p,pace_targets:p.pace_targets?.filter(t=>t.source==="tt" && t.seconds>0)})).filter(p=>p.pace_targets?.length) : allRows,
    pageSize = heartScreen ? 6 : 9,
    pages = Math.max(1, Math.ceil(rows.length / pageSize)),
    visibleRows = rows.slice((page % pages) * pageSize, (page % pages + 1) * pageSize),
    index = page % pages,
    stale = updated && now - updated > 20000;
  if (poster?.token===token && poster && !stale && campaignOpen(data, now, error)) {
    return <BreakScreen src={poster.src} heart={heartScreen} pending={data.record_reminder?.pending_count} onFail={()=>setPoster(null)}/>
  }
  const plan = c && !error && !stale && (data.guide27 || data.s1);
  const stage = plan ? tvStage(plan,c.starts_at,Date.now()+(data.serverOffset||0)) : null;
  const view = tvView(plan,stage,heartScreen,c?.has_pace_targets);
  if (view==="work") return <BlockGuide plan={plan} stage={stage} now={now} reminder={data.record_reminder}/>;
  if (view==="scale" && data.s1) {
    const {pin,rows:members,name,type}=data.s1;
    const sweat=type?.endsWith("_sweat");
    const block=stage==="WARM-UP"?"A":stage;
    return <main style={{background:"#062f28",color:"#fff",padding:"3vh 3vw",height:"100dvh",boxSizing:"border-box"}}>
      <div style={{fontSize:"2.4vw",fontWeight:700,color:"#c4ff92"}}>{stage} · {name}　{pin&&pin!=="auto"?"MANUAL":"AUTO"}　{sweat?"PERSONAL TARGETS":block==="A"?"MAIN LOAD ON TV1":block==="B"?"ACCESSORY":"GAME"}</div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gridTemplateRows:"repeat(3,1fr)",gap:"1.4vh",height:data.record_reminder?.pending_count>0?"76vh":"82vh",marginTop:"2vh"}}>
        {!members.length&&<p style={{fontSize:"2vw"}}>Waiting for athletes to join.</p>}
        {members.slice(0,6).map((r,j)=>{
          const next=r.skills.filter(s=>block==="ALL" || s.block===block);
          const start=(Math.floor(now/8000)%Math.max(1,Math.ceil(next.length/3)))*3;
          return <section key={j} style={{background:"#11473d",padding:"1.5vh 1.5vw",borderRadius:"1vw",overflow:"hidden"}}>
            <div style={{fontSize:"3.7vh",fontWeight:800,color:"#c4ff92",whiteSpace:"nowrap",textOverflow:"ellipsis",overflow:"hidden"}}>{r.name}</div>
            {!next.length&&<div>No scaling for this block</div>}{next.slice(start,start+3).map((s,k)=><div key={k} style={{display:"flex",justifyContent:"space-between",gap:"1vw",fontSize:"min(2.9vh,1.62vw)",lineHeight:1.6}}><span>{s.block!==block?s.block+" · ":""}{scaleLabel(s.label)}</span><b style={{textAlign:"right"}}>{scaleValue(s.value)}</b></div>)}
          </section>
        })}
      </div>
      <div style={{fontSize:"2vh"}}>×2 = PER HAND　 /　 FIRST BAR = WARM-UP ONLY　 /　 FOLLOW COACH ADJUSTMENTS</div>
      <Reminder reminder={data.record_reminder}/>
    </main>
  }
  return (
    <main
      className={`group-display ${heartScreen ? "heart-rate" : "recommendations"}`}
    >
      <header>
        <div>
          <span className="tv-brand">NOLTO GYM</span>
          <span className="tv-mode">
            {heartScreen ? "HEART RATE" : "TRAINING GUIDE"}
          </span>
        </div>
        <div className="tv-header-right">
          <span>{data?.wall || "GROUP TRAINING"}</span>
        </div>
      </header>
      <Reminder reminder={data?.record_reminder}/>
      {error && (
        <div className="tv-warning" role="alert">
          {stale
            ? "연결 지연 · 아래 내용은 마지막으로 확인된 화면이에요."
            : error}
        </div>
      )}
      {(c || heartScreen) ? (
        <>
          <section className="tv-title">
            <div>
              <p>
                {c ? `${classTime(c.starts_at)} · 수업 진행 중` : "자유 운동"}
              </p>
              <h1>{c?.title || "실시간 심박"}</h1>
            </div>
            {!heartScreen && <div>
              <h2>{c?.has_pace_targets ? "개인별 목표 페이스" : m ? movementLabel(m) : "함께하는 오늘 운동"}</h2>
              <p>
                {m?.kind === "weight"
                  ? `${prescriptionText(m)} · ${loadLabel(m)} (${m.unit})`
                  : "코치의 안내를 확인하세요."}
              </p>
            </div>}
          </section>
          {heartScreen ? (
            rows.length ? (
              <section className="tv-grid tv-heart-grid" aria-label="멤버별 실시간 심박">
                {visibleRows.map((person) => (
                  <article key={person.id}>
                    <h2>{person.name}</h2>
                    <iframe
                      title={`${person.name} 실시간 심박`}
                      src={person.widget_url}
                      referrerPolicy="no-referrer"
                      sandbox="allow-scripts allow-same-origin"
                    />
                    <span>BPM</span>
                  </article>
                ))}
              </section>
            ) : <p className="tv-empty">{c ? "심박 공개를 켠 참여 멤버가 여기에 표시돼요." : "수업 외 심박 공개를 켠 멤버가 여기에 표시돼요."}</p>
          ) : (
          <section className="tv-grid">
            {visibleRows.map((p, rowIndex) => (
              <article key={p.id}>
                <div className="tv-person-heading">
                  <h2>{p.name?.trim() || `참가자 ${index * 9 + rowIndex + 1}`}</h2>
                  <span>{levels[p.difficulty]}</span>
                </div>
                  {p.pace_targets?.length ? <PaceTargets targets={p.pace_targets} tv /> : <>
                    <strong
                      className={`tv-value ${m?.training_type === "strength" ? "tv-strength" : ""}`}
                    >
                      {m?.training_type === "strength" ? (
                        <span className="tv-set-values">
                          {m.sets.map((s, i) => (
                            <span key={i}>
                              <small>Set {i + 1}</small>
                              {p.recommendations?.[m.id]?.sets?.[i]?.weight != null ? <>{p.recommendations[m.id].sets[i].weight}<small>{m.unit}</small></> : <small>{m.id==="s1-bomb_strength-6"?"Coach · 1RM":m.exercise_id==="clean_jerk"&&/^s1-bomb_strength-[1-5]$/.test(m.id)?"코치와 시작 중량 결정":"Ask your coach"}</small>}
                            </span>
                          ))}
                        </span>
                      ) : m?.kind === "weight" ? (
                        p.recommendations?.[m.id]?.weight != null ? (
                          <>
                            {p.recommendations[m.id].weight}
                            <small>{m.unit}</small>
                          </>
                        ) : (
                          "Ask your coach"
                        )
                      ) : m?.kind === "participation" ? (
                        "함께 도전"
                      ) : (
                        "프로그램 확인"
                      )}
                    </strong>
                    <p>
                      {m?.kind === "weight"
                        ? sourceLabels[p.recommendations?.[m.id]?.source]
                        : "코치 안내에 따라 진행하세요."}
                    </p>
                  </>}
              </article>
            ))}
          </section>
          )}
          {!heartScreen && !rows.length && (
            <div className="tv-empty">
              {c?.has_pace_targets ? "TT를 입력한 멤버의 목표 페이스가 표시돼요." : "수업에 참여한 멤버의 추천 중량이 표시돼요."}
            </div>
          )}
        </>
      ) : (
        <div className="tv-empty">
          <h1>READY TO TRAIN</h1>
          <p>
            {error
              ? "연결 상태를 확인해 주세요."
              : "수업 시작 시간에 화면이 자동으로 열려요."}
          </p>
        </div>
      )}
      <footer>
        <span>
          {!heartScreen && movementCount > 1
            ? `운동 ${movementIndex + 1}/${movementCount} · `
            : ""}
          {heartScreen
            ? "놀토짐 그룹수업"
            : c?.has_pace_targets ? "프로필 → 운동 기록 → TT 입력·수정" : "추천 중량은 코치와 확인하고 시작하세요."}
        </span>
        <span>
          {pages > 1 ? `${index + 1} / ${pages} · ` : ""}
          {updated
            ? `최근 연결 ${new Date(updated).toLocaleTimeString("ko-KR")}`
            : "연결 중…"}
        </span>
      </footer>
    </main>
  );
}
