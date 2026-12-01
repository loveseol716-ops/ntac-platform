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
function HeartRateTest() {
  const [participants, setParticipants] = useState([]);
  const [error, setError] = useState("");

  function addParticipant(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const name = String(fields.get("name")).trim();
    const input = String(fields.get("widget")).trim();
    const widget = URL.canParse(input) ? new URL(input) : null;
    if (!name || widget?.origin !== "https://pulsoid.net"
      || !/^\/widget\/view\/[a-zA-Z0-9_-]+\/?$/.test(widget.pathname)
      || widget.username || widget.password) {
      setError("닉네임과 Pulsoid에서 복사한 위젯 링크를 입력해 주세요.");
      return;
    }
    const url = widget.origin + widget.pathname;
    if (participants.some((participant) => participant.url === url)) {
      setError("이미 추가한 위젯이에요.");
      return;
    }
    setParticipants([...participants, { name, url }]);
    setError("");
    event.currentTarget.reset();
  }

  return (
    <section className="g-panel">
      <h2>실시간 심박 테스트</h2>
      <p>휴대폰에서 Pulsoid를 연결한 다음, 심박 숫자 위젯 링크를 추가하세요.</p>
      <form className="g-actions" onSubmit={addParticipant}>
        <label>닉네임 <input name="name" maxLength={24} required /></label>
        <label>위젯 링크 <input name="widget" type="url" autoComplete="off" required /></label>
        <button type="submit" disabled={participants.length >= 9}>추가</button>
      </form>
      {error && <p role="alert">{error}</p>}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16 }}>
        {participants.map(({ name, url }) => (
          <article key={url} className="g-panel">
            <h3>{name}</h3>
            <iframe title={`${name} 실시간 심박`} src={url}
              referrerPolicy="no-referrer" style={{ border: 0, width: "100%", height: 120 }} />
            <button type="button" onClick={() => {
              setParticipants((current) => current.filter((participant) => participant.url !== url));
              setError("");
            }}>제거</button>
          </article>
        ))}
      </div>
    </section>
  );
}

export default function GroupDisplay({ token }) {
  const [heartRateTest, setHeartRateTest] = useState(false);
  const [data, setData] = useState(null),
    [error, setError] = useState(""),
    [updated, setUpdated] = useState(null),
    [page, setPage] = useState(0),
    [now, setNow] = useState(Date.now()),
    [clockOffset, setClockOffset] = useState(0);
  useEffect(() => {
    let live = true,
      timer,
      request,
      lastSuccess = 0;
    const poll = async () => {
      const controller = new AbortController();
      request = controller;
      const timeout = setTimeout(() => controller.abort(), 8000);
      const sent = Date.now();
      try {
        const { data, error } = await client
          .rpc("group_live_display", { display_token: token })
          .abortSignal(controller.signal);
        if (error) throw error;
        if (live) {
          setData(data);
          const received = Date.now();
          lastSuccess = received;
          setUpdated(received);
          setClockOffset(Date.parse(data.updated_at) - (sent + received) / 2);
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
    const clock = setInterval(() => setNow(Date.now()), 250);
    return () => { clearInterval(timer); clearInterval(clock); };
  }, []);
  const c = data?.class,
    m = c?.movements.find((x) => x.id === data.movement_id) || c?.movements[0],
    timerScreen = data?.kind === "results",
    rows = data?.participants || [],
    remaining = data?.timer_end
      ? Math.max(0, Math.ceil((Date.parse(data.timer_end) - now - clockOffset) / 1000))
      : data?.timer_remaining,
    pages = Math.max(1, Math.ceil(rows.length / 9)),
    index = page % pages,
    stale = updated && now - updated > 20000;
  return (
    <main
      className={`group-display ${timerScreen ? "results" : "recommendations"}`}
    >
      <header>
        <div>
          <span className="tv-brand">NOLTO GYM</span>
          <span className="tv-mode">
            {timerScreen ? "CLASS TIMER" : "TRAINING GUIDE"}
          </span>
        </div>
        <div className="tv-header-right">
          <span>{data?.wall || "GROUP TRAINING"}</span>
          {timerScreen && (
            <button onClick={() => setHeartRateTest((open) => !open)}>
              {heartRateTest ? "심박 테스트 닫기" : "심박 테스트"}
            </button>
          )}
          <button
            onClick={() => document.documentElement.requestFullscreen?.()}
          >
            전체 화면
          </button>
        </div>
      </header>
      {timerScreen && heartRateTest && <HeartRateTest />}
      {error && (
        <div className="tv-warning" role="alert">
          {stale
            ? "연결 지연 · 아래 내용은 마지막으로 확인된 화면이에요."
            : error}
        </div>
      )}
      {c ? (
        <>
          <section className="tv-title">
            <div>
              <p>
                {classTime(c.starts_at)} · 수업 진행 중
              </p>
              <h1>{c.title}</h1>
            </div>
            <div>
              <h2>{m ? movementLabel(m) : "함께하는 오늘 운동"}</h2>
              <p>
                {m?.kind === "weight"
                  ? `${prescriptionText(m)} · ${loadLabel(m)} (${m.unit})`
                  : timerScreen
                    ? "코치가 타이머를 제어해요."
                    : "코치의 안내를 확인하세요."}
              </p>
            </div>
          </section>
          {timerScreen ? (
            <section className="tv-empty">
              <h1 style={{ fontVariantNumeric: "tabular-nums", fontSize: "clamp(5rem, 20vw, 18rem)" }}>
                {remaining == null ? "–:––" : `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}`}
              </h1>
              <p>{remaining == null ? "타이머 대기" : remaining === 0 ? "시간 종료" : data.timer_end ? "진행 중" : "일시정지"}</p>
            </section>
          ) : (
          <section className="tv-grid">
            {rows.slice(index * 9, index * 9 + 9).map((p) => (
              <article key={p.id}>
                <div className="tv-person-heading">
                  <h2>{p.name}</h2>
                  <span>{levels[p.difficulty]}</span>
                </div>
                  <>
                    <strong
                      className={`tv-value ${m?.training_type === "strength" ? "tv-strength" : ""}`}
                    >
                      {m?.training_type === "strength" ? (
                        <span className="tv-set-values">
                          {m.sets.map((s, i) => (
                            <span key={i}>
                              <small>{i + 1}세트</small>
                              {p.recommendations?.[m.id]?.sets?.[i]?.weight ??
                                "확인"}
                              <small>{m.unit}</small>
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
                  </>
              </article>
            ))}
          </section>
          )}
          {!timerScreen && !rows.length && (
            <div className="tv-empty">
              수업 참여를 누르면 별명과 추천 중량이 표시돼요.
              <p>TV 공개에 동의한 회원의 별명과 추천 중량이 표시돼요.</p>
            </div>
          )}
        </>
      ) : (
        <div className="tv-empty">
          <h1>READY TO TRAIN</h1>
          <p>
            {error
              ? "연결 상태를 확인해 주세요."
              : "코치가 수업 화면을 시작할 때까지 기다려 주세요."}
          </p>
        </div>
      )}
      <footer>
        <span>
          {c?.movements.length > 1
            ? `운동 ${(data.movement_index ?? 0) + 1}/${c.movements.length} · `
            : ""}
          {timerScreen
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
