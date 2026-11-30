import { useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase.js";
import { useClassClock } from "./classClock.js";
import { classTime, movementLabel, seoulDate } from "./model.js";
import { checked, listClasses, rpc } from "./api.js";
export default function WallControl() {
  const [walls, setWalls] = useState([]),
    [wall, setWall] = useState(""),
    [links, setLinks] = useState(null),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const now = useClassClock();
  const [classes, setClasses] = useState([]);
  const [classId, setClassId] = useState("");
  const [seconds, setSeconds] = useState(60);
  const currentWall = walls.find((entry) => entry.id === wall);
  const available = classes.filter((entry) => {
    const start = Date.parse(entry.starts_at);
    return ["published", "open", "live"].includes(entry.status)
      && now >= start - 30 * 60_000 && now < start + entry.duration_minutes * 60_000;
  });
  const currentClass = classes.find((entry) => entry.id === currentWall?.class_id);
  const isLive = Date.parse(currentWall?.live_until) > now;
  const selectedClass = available.some((entry) => entry.id === classId) ? classId : available[0]?.id || "";
  const command = (action) => act(() => rpc("group_live_wall", {
    wid: wall,
    cid: action === "start" ? selectedClass : currentWall.class_id,
    action,
    seconds: action === "timer" ? Number(seconds) : 0,
  }));
  async function load() {
    const [data, upcoming] = await Promise.all([checked(
      supabase
        .from("group_walls")
        .select("*")
        .order("updated_at", { ascending: false }),
    ), listClasses(seoulDate(), "week")]);
    setClasses(upcoming);
    setWalls(data);
    setWall((w) => w || data[0]?.id || "");
  }
  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, []);
  async function act(fn) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await fn();
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const url = (token) =>
    `${location.origin}${import.meta.env.BASE_URL}#display=${token}`;
  return (
    <section className="g-panel">
      <div className="g-heading">
        <h2>TV 자동 연결</h2>
        {
          <button
            disabled={busy}
            onClick={() =>
              act(async () => {
                const title = prompt(
                  "TV 묶음 이름을 입력하세요.",
                  "메인 운동장",
                );
                if (!title) return;
                const result = await rpc("group_create_wall", {
                  wall_title: title,
                });
                setLinks(result);
                setWall(result.id);
              })
            }
          >
            + TV 연결 만들기
          </button>
        }
      </div>
      <p className="g-muted">
        TV 1은 현재 운동과 추천 중량, TV 2는 수업 타이머를 보여줘요.
      </p>
      {error && (
        <p role="alert" className="g-error">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="g-success">
          {message}
        </p>
      )}
      {links && (
        <div className="g-tv-links">
          <p>
            아래 링크를 각 TV의 브라우저·웹 앱 실행 기기에 한 번씩 열어 주세요.
            링크는 이 화면에서만 제공되며 90일 동안 유효해요.
          </p>
          {[
            ["recommendations", "TV 1 · 추천 중량"],
            ["results", "TV 2 · 타이머"],
          ].map(([k, label]) => (
            <div key={k}>
              <strong>{label}</strong>
              <div className="g-actions">
                <a href={url(links[k])} target="_blank" rel="noreferrer">
                  화면 열기 ↗
                </a>
                <button
                  onClick={() =>
                    navigator.clipboard
                      .writeText(url(links[k]))
                      .then(() => setMessage(`${label} 링크를 복사했어요.`))
                      .catch(() => setError("아래 링크를 직접 복사해 주세요."))
                  }
                >
                  링크 복사
                </button>
              </div>
              <input
                readOnly
                aria-label={`${label} 링크`}
                value={url(links[k])}
                onFocus={(e) => e.target.select()}
              />
            </div>
          ))}
        </div>
      )}
      {walls.length ? (
        <>
          <label>
            TV 묶음
            <select value={wall} onChange={(e) => setWall(e.target.value)}>
              {walls.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            송출할 수업
            <select value={selectedClass} onChange={(event) => setClassId(event.target.value)}>
              <option value="">송출 가능한 수업을 선택하세요</option>
              {available.map((entry) => (
                <option key={entry.id} value={entry.id}>{classTime(entry.starts_at)} · {entry.title}</option>
              ))}
            </select>
          </label>
          <div className="g-actions">
            <button disabled={busy || !selectedClass} onClick={() => command("start")}>수업 송출 시작</button>
            <button disabled={busy || !isLive} onClick={() => command("stop")}>송출 종료</button>
          </div>
          {isLive && (
            <>
              <p role="status">{currentClass?.title || "수업 송출 중"} · {currentClass?.movements?.[currentWall.live_movement] ? movementLabel(currentClass.movements[currentWall.live_movement]) : "운동 안내"}</p>
              <div className="g-actions">
                <button disabled={busy || currentWall.live_movement === 0} onClick={() => command("previous")}>이전 운동</button>
                <button disabled={busy || currentWall.live_movement + 1 >= (currentClass?.movements?.length || 0)} onClick={() => command("next")}>다음 운동</button>
              </div>
              <label>타이머(초)
                <input type="number" min="1" max="7200" step="1" value={seconds} onChange={(event) => setSeconds(event.target.value)} />
              </label>
              <div className="g-actions">
                <button disabled={busy || !Number.isInteger(Number(seconds)) || seconds < 1 || seconds > 7200} onClick={() => command("timer")}>타이머 시작</button>
                <button disabled={busy || !currentWall.timer_end} onClick={() => command("pause")}>일시정지</button>
                <button disabled={busy || !(currentWall.timer_remaining > 0)} onClick={() => command("resume")}>재개</button>
              </div>
            </>
          )}
          <details className="g-class-options">
            <summary>연결 관리</summary>
            <div className="g-actions">
              {
                <button
                  disabled={busy}
                  onClick={() => {
                    if (
                      confirm(
                        "이 TV 묶음의 연결 링크를 해제할까요? 다시 연결하려면 새 링크가 필요해요.",
                      )
                    )
                      act(async () => {
                        await rpc("group_control_wall", {
                          wid: wall,
                          cid: null,
                          revoke_link: true,
                        });
                        setMessage("TV 연결을 해제했어요.");
                      });
                  }}
                >
                  연결 해제
                </button>
              }
            </div>
          </details>
        </>
      ) : (
        <p className="g-empty">‘TV 연결’에서 먼저 TV 묶음을 만들어 주세요.</p>
      )}
      {
        <p className="g-muted">
          TV에는 공개에 동의한 멤버의 별명과 추천 중량이 표시돼요.
        </p>
      }
    </section>
  );
}
