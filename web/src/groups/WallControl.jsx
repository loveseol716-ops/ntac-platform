import { StationKey } from "./WatchPairing.jsx";
import HeartRateConnectionTest from "./HeartRateConnectionTest.jsx";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase.js";
import { useClassClock } from "./classClock.js";
import { classTime, movementLabel, seoulDate } from "./model.js";
import { checked, listClasses, rpc } from "./api.js";
export default function WallControl() {
  const [walls, setWalls] = useState([]),
    [wall, setWall] = useState(""),
    [links, setLinks] = useState(null),
    [linksVersion, setLinksVersion] = useState(0),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [heartRateMembers, setHeartRateMembers] = useState([]);
  const now = useClassClock();
  const [classes, setClasses] = useState([]);
  const [classId, setClassId] = useState("");
  const currentWall = walls.find((entry) => entry.id === wall);
  const storedLinks = currentWall && links?.id === wall ? links : null;
  const available = classes.filter((entry) => {
    const start = Date.parse(entry.starts_at);
    return ["published", "open", "live"].includes(entry.status)
      && now >= start - 30 * 60_000 && now < start + Math.max(entry.duration_minutes, 60) * 60_000;
  });
  const scheduledClass = available.filter((entry) => Date.parse(entry.starts_at) <= now)
    .sort((a, b) => Date.parse(b.starts_at) - Date.parse(a.starts_at) || b.id.localeCompare(a.id))[0];
  const manualClass = Date.parse(currentWall?.live_until) > now
    ? available.find((entry) => entry.id === currentWall.class_id)
    : null;
  const activeClass = manualClass || scheduledClass;
  const currentClass = currentWall && activeClass?.id !== currentWall.stopped_class_id ? activeClass : null;
  const isLive = Boolean(currentClass);
  const controls = currentClass?.id === currentWall?.class_id ? currentWall : null;
  const movementIndex = controls?.live_movement ?? 0;
  const selectedClass = available.some((entry) => entry.id === classId) ? classId : available[0]?.id || "";
  const command = (action) => act(() => rpc("group_live_wall", {
    wid: wall,
    cid: action === "start" ? selectedClass : currentClass.id,
    action,
  }));
  const day = seoulDate(now);
  const load = useCallback(async (selectedWall) => {
    const [data, upcoming] = await Promise.all([checked(
      supabase
        .from("group_walls")
        .select("*")
        .order("updated_at", { ascending: false }),
    ), listClasses(day, "week")]);
    setClasses(upcoming);
    setWalls(data);
    setWall((w) => selectedWall || (data.some((entry) => entry.id === w) ? w : data[0]?.id || ""));
  }, [day]);
  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, [load]);
  useEffect(() => {
    if (!wall) return;
    let live = true;
    rpc("group_wall_links", { wid: wall }).then((result) => {
      if (live) setLinks(result);
    }).catch((e) => {
      if (live) setError(e.message);
    });
    return () => { live = false; };
  }, [wall, linksVersion]);
  useEffect(() => {
    if (!wall) { setHeartRateMembers([]); return; }
    let active = true;
    setHeartRateMembers([]);
    rpc("group_admin_heart_rates", { wid: wall }).then((members) => {
      if (active) setHeartRateMembers(members);
    }).catch((e) => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [wall, walls]);
  async function act(fn) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const selectedWall = await fn();
      await load(typeof selectedWall === "string" ? selectedWall : undefined);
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
                return result.id;
              })
            }
          >
            + TV 연결 만들기
          </button>
        }
      </div>
      <p className="g-muted">
        TV 화면은 수업 시작부터 60분간 표시돼요. 60분보다 긴 수업은 예정 종료 시간까지 표시돼요.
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
      {wall && <StationKey key={wall} wall={wall} />}
      <HeartRateConnectionTest />
      {walls.length ? (
        <>
          <label>
            TV 묶음
            <select value={wall} disabled={busy} onChange={(e) => { setLinks(null); setWall(e.target.value); }}>
              {walls.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.title}
                </option>
              ))}
            </select>
          </label>
          {storedLinks && (
            <div className="g-tv-links">
              <p>
                아래 링크를 각 TV의 브라우저·웹 앱 실행 기기에 한 번씩 열어 주세요.
                이 화면에서 링크를 다시 확인할 수 있어요.
              </p>
              {[
                ["recommendations", "TV 1 · 추천 중량"],
                ["results", "TV 2 · 실시간 심박"],
              ].filter(([k]) => storedLinks[k]).map(([k, label]) => (
                <div key={k}>
                  <strong>{label}</strong>
                  <small> · {seoulDate(storedLinks[k + "_expires_at"])}까지</small>
                  <div className="g-actions">
                    <a href={url(storedLinks[k])} target="_blank" rel="noreferrer">
                      화면 열기 ↗
                    </a>
                    <button
                      onClick={() =>
                        navigator.clipboard
                          .writeText(url(storedLinks[k]))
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
                    value={url(storedLinks[k])}
                    onFocus={(e) => e.target.select()}
                  />
                </div>
              ))}
              {(!storedLinks.recommendations || !storedLinks.results) && (
                <>
                  <p>확인할 수 있는 링크가 없거나 만료된 경우 새로 발급할 수 있어요.</p>
                  <button disabled={busy} onClick={() => act(async () => {
                    setLinks(await rpc("group_wall_links", { wid: wall, issue_missing: true }));
                  })}>TV 링크 발급</button>
                </>
              )}
            </div>
          )}
          <fieldset disabled={busy} className="g-panel">
            <legend>TV 2 · 심박수 표시 관리</legend>
            <label>
              표시 범위
              <select
                value={!currentWall?.heart_rate_enabled ? "off" : currentWall?.heart_rate_outside_class ? "outside_class" : "class_only"}
                onChange={(e) => {
                  const mode = e.target.value;
                  act(async () => {
                    await rpc("group_control_heart_rates", { wid: wall, mode });
                    setMessage("심박수 표시 설정을 변경했어요.");
                  });
                }}
              >
                <option value="class_only">수업 중에만 표시</option>
                <option value="outside_class">수업 외 공유도 허용</option>
                <option value="off">전체 심박수 숨김</option>
              </select>
            </label>
            <p className="g-muted">회원이 워치를 계속 켜두어도 이 설정이 우선 적용돼요. 숨긴 회원은 다시 표시할 때까지 다음 수업에서도 숨겨져요.</p>
            <button onClick={() => act(async () => {
              await rpc("group_control_heart_rates", { wid: wall, mode: "off" });
              setMessage("전체 심박수를 숨겼어요.");
            })}>전체 심박수 숨기기</button>
            <details>
              <summary>회원별 표시 관리</summary>
              {heartRateMembers.length ? heartRateMembers.map((member) => {
                const hidden = currentWall?.heart_rate_hidden_members?.includes(member.id);
                return <div key={member.id} className="g-actions">
                  <span>{member.name} · {hidden ? "숨김" : "표시 허용"}</span>
                  <button onClick={() => act(async () => {
                    await rpc("group_control_heart_rates", { wid: wall, member_id: member.id, hidden: !hidden });
                    setMessage(hidden ? "회원 심박수 표시를 허용했어요." : "회원 심박수를 숨겼어요.");
                  })}>{hidden ? "다시 표시" : "숨기기"}</button>
                </div>;
              }) : <p className="g-muted">심박수 공유를 설정한 회원이 없어요.</p>}
            </details>
          </fieldset>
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
            <button disabled={busy || !selectedClass} onClick={() => command("start")}>수동 송출 시작</button>
            <button disabled={busy || !isLive} onClick={() => command("stop")}>송출 종료</button>
          </div>
          {isLive && (
            <>
              <p role="status">{currentClass?.title || "수업 송출 중"} · {currentClass?.movements?.[movementIndex] ? movementLabel(currentClass.movements[movementIndex]) : "운동 안내"}</p>
              <div className="g-actions">
                <button disabled={busy || movementIndex === 0} onClick={() => command("previous")}>이전 운동</button>
                <button disabled={busy || movementIndex + 1 >= (currentClass?.movements?.length || 0)} onClick={() => command("next")}>다음 운동</button>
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
                        setLinks(null);
                        setLinksVersion((version) => version + 1);
                        setMessage("TV 연결을 해제했어요.");
                      });
                  }}
                >
                  연결 해제
                </button>
              }
              <button disabled={busy} onClick={() => {
                if (confirm(`‘${currentWall.title}’ TV 묶음을 삭제할까요? 연결된 TV의 링크도 만료돼요.`)) {
                  act(async () => {
                    await rpc("group_delete_wall", { wid: wall });
                    setLinks(null);
                    setMessage("TV 묶음을 삭제했어요.");
                  });
                }
              }}>TV 묶음 삭제</button>
            </div>
          </details>
        </>
      ) : (
        <p className="g-empty">‘TV 연결’에서 먼저 TV 묶음을 만들어 주세요.</p>
      )}
      {
        <p className="g-muted">
          TV에는 수업에 참여한 멤버의 추천 중량과 이름이 표시돼요. 별명이 있으면 별명을 표시해요.
        </p>
      }
    </section>
  );
}
