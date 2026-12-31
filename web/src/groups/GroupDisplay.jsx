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
const tvLabels={"데드":"Deadlift","기록 없을 때 첫 봉":"First bar","당기기":"Pull","밀기":"Press","KB":"KB","DB×2":"DB × 2","클린":"Clean","프런트 스쿼트":"Front Squat","바벨":"Barbell","박스":"Box","DB":"DB","버피":"Burpee","페이스":"Pace","스윙·당기기":"Swing / Pull","코어":"Core","스플릿 DB×2":"Split Squat DB × 2","프레스":"Press","풀업":"Pull-Up","푸시업":"Push-Up","KB×2":"KB × 2","백":"Sandbag","볼":"Med Ball","썰매 추가":"Sled +","월워크":"Wall Walk","점프":"Jump","친업":"Chin-Up","딥·지지":"Dip / Hold","프레스 DB×2":"Press DB × 2","딥":"Dip","라인":"Line","역위":"Inversion","바운드":"Bound","목표":"Target","코삭":"Cossack","전환":"Transition","이동":"Footwork","원판":"Plate","머슬업":"Muscle-Up","스내치":"Snatch","스텝":"Step","한발":"Single Leg","벤치":"Bench","벤치 DB×2":"Bench DB × 2","풀오버":"Pullover","벽":"Wall","대기":"Start","출력":"Effort","줄넘기":"Rope","셔틀":"Shuttle","추가":"Added load","덤벨×2":"DB × 2","로우×2":"Row DB × 2","풀업·지지":"Pull / Hold","공통 바벨":"Barbell"};
const tvValues={"받침 10cm":"10 cm blocks","기본":"Standard","링 로우":"Ring Row","밴드 풀업":"Banded Pull-Up","인클라인":"Incline","파이크":"Pike","박스 파이크":"Box Pike","행 + 푸시프레스":"Hang + Push Press","파워 + 푸시저크":"Power + Push Jerk","당일 콤플렉스":"Full complex","스텝백":"Step back","일반":"Standard","점프":"Jump","견갑·링":"Scap / Rings","작은 킵·밴드":"Small kip / Band","킵·스트릭트":"Kip / Strict","바닥":"Floor","니업":"Knee Raise","니업·할로우":"Knees / Hollow","맨몸":"Bodyweight","보조 하강":"Assisted negative","4초 하강":"4s negative","핸드릴리스":"Hand release","스텝 20cm":"Step 20 cm","스텝 40cm":"Step 40 cm","점프 50cm":"Jump 50 cm","낮은 스텝":"Low step","박스 워크인":"Box Walk-In","부분 60cm":"Partial 60 cm","전체 25cm":"Full 25 cm","스텝":"Step","낮은 양발":"Low two-foot","박스":"Box","누워 다리들기":"Lying Leg Raise","행잉 니업":"Hanging Knee Raise","언더그립 로우":"Supinated Row","밴드":"Band","벤치 지지":"Bench support","발 보조":"Foot assisted","링":"Rings","스텝오버":"Step over","점프오버":"Jump over","바 딥":"Bar Dip","옆걸음":"Side step","작은 홉":"Small hop","양발 홉":"Two-foot hop","벤치 플랭크":"Bench Plank","벽 지지":"Wall support","무릎 지지":"Knee support","턱 홀드":"Tuck Hold","할로우":"Hollow","짧은 점프":"Short jump","한발 정지":"Single-leg stick","양발 짧게":"Short two-foot","양발":"Two-foot","지지":"Supported","부분":"Partial","거리 70%":"70% distance","거리 85%":"85% distance","거리 100%":"100% distance","낮은 바":"Low Bar","턱":"Tuck","걷기":"Walk","셔플":"Shuffle","푸시업":"Push-Up","높은 지지":"High support","링 로우 5":"5 Ring Rows","풀업 3":"3 Pull-Ups","지지대":"Support","피스톨":"Pistol","데드버그":"Dead Bug","턱 지지":"Tuck Support","행 클린+프레스 기술 3회":"3 Hang Clean + Press","파워클린+푸시저크":"Power Clean + Push Jerk","클린앤저크":"Clean & Jerk","맨몸 스쿼트":"Air Squat","맨몸 점프":"Unloaded jump","벽":"Wall","전체":"Full","가벼운 봉":"Light bar","벤치":"Bench Press","양손 링 로우":"Two-arm Ring Row","밴드·보조 로우":"Band / Assisted Row","Strict·한팔":"Strict / Single-arm","행 파워·가벼운 봉":"Hang Power, light","파워 스내치":"Power Snatch","스내치":"Snatch","동시 점프":"Synchro jump","행잉":"Hanging","한발":"Single leg","서기":"Standing","스쿼트":"Squat","랜덤":"Random","제자리":"In place","싱글":"Single-Unders","더블":"Double-Unders","조깅":"Jog","가속":"Accelerate","중량":"Weighted","없음":"None","박스 4":"4 Box Walks","부분 3":"3 Partial","전체 3":"3 Full","링 로우 6":"6 Ring Rows","풀업 5":"5 Pull-Ups","링·벤치":"Ring / Bench","밴드·파이크":"Band / Pike","보조·벽":"Assisted / Wall","박스 5":"5 Box Walks","부분 4":"4 Partial","전체 4":"4 Full"};
export default function GroupDisplay({ token }) {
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
      const controller = new AbortController();
      request = controller;
      const timeout = setTimeout(() => controller.abort(), 8000);
      try {
        const { data, error } = await client
          .rpc("nolto_display", { display_token: token })
          .abortSignal(controller.signal);
        if (error) throw error;
        const { data: recordReminder } = await client.rpc(
          "group_record_reminder",
          { display_token: token },
        );
        if (live) {
          setData({ ...data, record_reminder: recordReminder });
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
    rows = (heartScreen ? data?.heart_rates : data?.participants) || [],
    pageSize = heartScreen ? 6 : 9,
    pages = Math.max(1, Math.ceil(rows.length / pageSize)),
    visibleRows = rows.slice((page % pages) * pageSize, (page % pages + 1) * pageSize),
    index = page % pages,
    stale = updated && now - updated > 20000;
  if (data?.s1 && (!c?.has_pace_targets || Math.floor(now/10000)%2===1) && c && !error && !stale && !(data.record_reminder?.pending_count > 0)) {
    const {pin,anchor,rows:members,at,name,type}=data.s1;
    const sweat=type?.endsWith("_sweat");
    const minutes=(now-Date.parse(anchor||c.starts_at))/60000;
    const block=pin && pin!=="auto"?pin:type==="bomb_sweat"&&at[0]===8&&name?.includes("E08")?"ALL":minutes>=at[2]?"C":minutes>=at[1]?"B":"A";
    return <main style={{background:"#062f28",color:"#fff",padding:"3vh 3vw",height:"100dvh",boxSizing:"border-box"}}>
      <div style={{fontSize:"2.4vw",fontWeight:700,color:"#c4ff92"}}>{block} · {name}　{pin&&pin!=="auto"?"MANUAL":"AUTO"}　{sweat?"PERSONAL TARGETS":block==="A"?"MAIN LOAD ON TV1":block==="B"?"ACCESSORY":"GAME"}</div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gridTemplateRows:"repeat(3,1fr)",gap:"1.4vh",height:"82vh",marginTop:"2vh"}}>
        {!members.length&&<p style={{fontSize:"2vw"}}>TV 표시 참여자를 기다리고 있습니다.</p>}
        {members.slice(0,6).map((r,j)=>{
          const chosen=r.skills.filter(s=>block==="ALL" || s.block===block);
          const preview=r.skills.filter(s=>s.block==="B");
          const next=block==="A" && preview.length && (!sweat||!chosen.length)?[...chosen,...preview]:chosen;
          const start=(Math.floor(now/8000)%Math.max(1,Math.ceil(next.length/3)))*3;
          return <section key={j} style={{background:"#11473d",padding:"1.5vh 1.5vw",borderRadius:"1vw",overflow:"hidden"}}>
            <div style={{fontSize:"3.7vh",fontWeight:800,color:"#c4ff92",whiteSpace:"nowrap",textOverflow:"ellipsis",overflow:"hidden"}}>{r.name}</div>
            {!next.length&&<div>이 블록은 개별 안내 없음</div>}{next.slice(start,start+3).map((s,k)=><div key={k} style={{display:"flex",justifyContent:"space-between",gap:"1vw",fontSize:"min(2.9vh,1.62vw)",lineHeight:1.6}}><span>{s.block!==block?s.block+" · ":""}{tvLabels[s.label]||s.label}</span><b style={{textAlign:"right"}}>{tvValues[s.value]||s.value.replace("남/여","M/F")}</b></div>)}
          </section>
        })}
      </div>
      <div style={{fontSize:"2vh"}}>×2 = PER HAND　 /　 FIRST BAR = WARM-UP ONLY　 /　 FOLLOW COACH ADJUSTMENTS</div>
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
      {data?.record_reminder?.pending_count > 0 && (
        <section className="tv-record-reminder" role="alert">
          <strong>운동 기록을 입력해 주세요</strong>
          <span>
            {data.record_reminder.title} · 미입력 {data.record_reminder.pending_count}명
            {data.record_reminder.phase === "closing"
              ? " · 수업 종료 5분 전"
              : " · 다음 수업 시작 전까지"}
          </span>
        </section>
      )}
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
                              <small>{i + 1}세트</small>
                              {p.recommendations?.[m.id]?.sets?.[i]?.weight != null ? <>{p.recommendations[m.id].sets[i].weight}<small>{m.unit}</small></> : <small>코치 확인</small>}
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
                          "코치 확인"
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
              수업에 참여한 멤버의 추천 중량이 표시돼요.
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
            : "추천 중량은 코치와 확인하고 시작하세요."}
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
