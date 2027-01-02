
import { MySweatPaces } from "./SweatPace.jsx";
import GroupNotices from "./GroupNotices.jsx";
import {RecordTabs,Reports} from "./SweatReports.jsx";
import LastSetRecord, { quickLifts } from "./LastSetRecord.jsx";
import { timedClass, useClassClock } from "./classClock.js";
import MemberCalendar from "./MemberCalendar.jsx";
import WeeklyOverview from "./WeeklyOverview.jsx";
import TrainingJourney, {
  TrainingContext,
  TrainingPositionBar,
} from "./TrainingJourney.jsx";
import { trainingClass } from "./trainingCycle.js";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  rpc,
  listClasses,
  listExercises,
  loadDetail,
  saveParticipant,
  history,
  listWeeks,
} from "./api.js";
import {
  seoulDate,
  classTime,
  stateLabels,
  participantLabels,
  resultText,
  movementLabel,
  programVisibleFrom,
} from "./model.js";
import {
  Program,
  Recommendations,
  RecordEditor,
} from "./shared.jsx";
import "./Groups.css";
export default function GroupMember({ profile }) {
  const now = useClassClock();
  const [tab, setTab] = useState("today"),
    [minDay, setMinDay] = useState(programVisibleFrom()),
    [view, setView] = useState("month"),
    [day, setDay] = useState(seoulDate()),
    [classes, setClasses] = useState([]),
    [exercises, setExercises] = useState([]),
    [records, setRecords] = useState([]),
    [membership, setMembership] = useState(null),
    [weeks, setWeeks] = useState([]),
    [pendingRecords, setPendingRecords] = useState([]);
  const [selected, setSelected] = useState(
      new URLSearchParams(location.search).get("class"),
    ),
    [detail, setDetail] = useState(null),
    [editing, setEditing] = useState(null),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true),
    [version, setVersion] = useState(0);
  const lock = useRef(false);
  useEffect(()=>{
    const reload=()=>setVersion(v=>v+1);
    window.addEventListener("ntac-benchmarks-saved",reload);
    return ()=>window.removeEventListener("ntac-benchmarks-saved",reload);
  },[]);
  const refreshPendingRecords = useCallback(async () => {
    const rows = await rpc("group_my_pending_records");
    setPendingRecords(Array.isArray(rows) ? rows : []);
  }, []);
  useEffect(() => {
    let live = true;
    const refresh = () =>
      rpc("group_my_pending_records")
        .then((rows) => live && setPendingRecords(Array.isArray(rows) ? rows : []))
        .catch(() => {});
    refresh();
    const timer = setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    return () => {
      live = false;
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [profile.id]);
  useEffect(() => {
    if (day < minDay) setDay(minDay);
  }, [day, minDay]);
  useEffect(() => {
    let live = true;
    setLoading(true);
    setError("");
    Promise.all([
      listClasses(day, "month"),
      listExercises(),
      history(),
      rpc("group_bootstrap"),
      listWeeks(day),
    ])
      .then(([cs, es, rs, ctx, ws]) => {
        if (live) {
          setClasses(cs);
          setWeeks(ws);
          setExercises(es);
          setRecords(rs);
          setMembership(ctx.member);
          setMinDay(ctx.program_visible_from || programVisibleFrom());
        }
      })
      .catch((e) => live && setError(e.message))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [day, profile.id, version]);
  useEffect(() => {
    let live = true;
    const refresh = () =>
      Promise.all([
        listClasses(day, "month"),
        history(),
        listWeeks(day),
        rpc("group_bootstrap"),
      ])
        .then(([cs, rs, ws, ctx]) => {
          if (live) {
            setClasses(cs);
            setWeeks(ws);
            setRecords(rs);
            setMinDay(ctx.program_visible_from || programVisibleFrom());
          }
        })
        .catch((e) => {
          if (live) {
            setDetail(null);
            setError(e.message);
          }
        });
    const timer = setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    return () => {
      live = false;
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [day, profile.id]);
  const refreshDetail = useCallback(async () => {
    if (selected) setDetail(await loadDetail(selected));
  }, [selected]);
  useEffect(() => {
    let live = true;
    setDetail(null);
    if (!selected) return;
    const refresh = () =>
      loadDetail(selected)
        .then((d) => live && setDetail(d))
        .catch((e) => {
          if (live) {
            setDetail(null);
            setError(e.message);
          }
        });
    refresh();
    const timer = setInterval(refresh, 15000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [selected, version]);
  async function act(fn, msg) {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await fn();
      await refreshPendingRecords();
      await refreshDetail();
      setVersion((v) => v + 1);
      setMessage(msg);
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const c = timedClass(detail?.class, now),
    p = detail?.participants.find((p) => p.user_id === profile.id);
  const pendingRecord = pendingRecords[0] || null;
  const mandatoryRecord = !!pendingRecord;
  useEffect(() => {
    if (!pendingRecord) return;
    setTab("today");
    setSelected(pendingRecord.class_id);
    setEditing(null);
  }, [pendingRecord?.class_id]);
  useEffect(() => {
    if (
      mandatoryRecord &&
      pendingRecord?.class_id === selected &&
      p &&
      !editing
    ) {
      setEditing(p);
    }
  }, [mandatoryRecord, pendingRecord?.class_id, selected, p?.id, p?.revision, editing]);
  const sweat = ["gentle_sweat", "bomb_sweat"].includes(trainingClass(c));
  const canEdit =
    p &&
    !p.finalized &&
    ["live", "ended"].includes(c?.status) &&
    (!c?.ended_at || now < new Date(c.ended_at).getTime() + 86400000) &&
    ["active", "completed"].includes(p.status);
  const openTab = (next) => {
    if (mandatoryRecord) return;
    setTab(next);
    setSelected(null);
    setEditing(null);
    setError("");
    setMessage("");
  };
  return (
    <main className="groups g-member" aria-label="그룹수업">

      {!selected && (tab === "today" || (tab === "programs" && weeks.some((w) => w.status === "published"))) && (
        <TrainingPositionBar date={tab === "programs" ? day : undefined} onOpen={() => openTab("journey")} />
      )}
      <nav className="g-tabs g-member-tabs" aria-label="그룹수업 메뉴">
        {[
          ["today", "수업 캘린더"],
          ["programs", "주간 프로그램"],
          ["notices", "공지"],
          ["history", "나의 기록"],
          ["journey", "트레이닝 여정"],
        ].map(([k, v]) => (
          <button
            key={k}
            className={tab === k ? "selected" : ""}
            aria-current={tab === k ? "page" : undefined}
            onClick={() => openTab(k)}
            disabled={mandatoryRecord}
          >
            {v}
          </button>
        ))}
      </nav>
      {!selected && tab === "today" && <GroupNotices compact onOpen={()=>openTab("notices")} />}
      {error && (
        <div className="g-error" role="alert">
          {error}
          <button onClick={() => setVersion((v) => v + 1)}>
            다시 불러오기
          </button>
        </div>
      )}
      {message && (
        <p role="status" className="g-success">
          {message}
        </p>
      )}
      {loading && selected && (
        <p className="g-muted" role="status">
          수업을 불러오고 있어요.
        </p>
      )}
      {selected ? (
        <>
          {!mandatoryRecord && <button
            className="g-back"
            onClick={() => {
              setSelected(null);
              setEditing(null);
            }}
          >
            ← 목록으로
          </button>}
          {mandatoryRecord && pendingRecord.class_id === selected && (
            <section className="g-record-gate" role="alert">
              <strong>수업 기록이 남아 있어요</strong>
              <p>
                {pendingRecord.title} 기록을 완료하면 그룹 수업 메뉴를 계속 이용할 수 있어요.
              </p>
            </section>
          )}
          {c && (
            <>
              <div className="g-heading">
                <p>
                  {seoulDate(c.starts_at)} · {classTime(c.starts_at)}
                </p>
                <span className={`g-badge ${c.status}`}>
                  {stateLabels[c.status]}
                </span>
              </div>
              <h2 className="g-member-class-title">{c.title}</h2>
              {(!p || ["planned", "left", "cancelled"].includes(p.status)) &&
                ["open", "live"].includes(c.status) &&
                (membership?.active ||
                  (p?.status === "planned" && p.exception_access)) && (
                  <button
                    className="g-primary g-full"
                    disabled={busy}
                    onClick={() =>
                      act(
                        () => rpc("group_join", { cid: c.id }),
                        sweat ? "수업에 참여했어요. 목표 페이스를 확인해 주세요." : "수업에 참여했어요. 추천 중량을 확인해 주세요.",
                      )
                    }
                  >
                    수업 참여
                  </button>
                )}
              {!p &&
                (!membership?.active ||
                  !["open", "live"].includes(c.status)) && (
                  <p className="g-empty">
                    {!membership?.active
                      ? "그룹 이용 권한을 코치에게 확인해 주세요."
                      : "수업 시작 30분 전부터 종료 시간까지 참여할 수 있어요."}
                  </p>
                )}
              {p && c.status === "live" && canEdit && !sweat && !!quickLifts(c).length && <button className="g-primary g-full" onClick={() => setEditing(p)}>운동 후 마지막 세트 기록</button>}
              {p && c.status === "ended" && (
                <>
                  <section className="g-panel">
                    <div className="g-heading">
                      <h3>수업 후 기록</h3>
                      <span className="g-badge">
                        {p.status === "active"
                          ? "기록 대기"
                          : participantLabels[p.status]}
                      </span>
                    </div>
                    <p className="g-muted">
                      {sweat ? "필요한 경우 운동 결과를 남겨 주세요." : "마지막으로 완료한 세트의 중량·반복 수·RPE를 남겨 주세요."} 종료 후 24시간까지 수정할 수 있어요.
                    </p>
                    {c.movements.map((m) => (
                      <div key={m.id} className="g-recommendation">
                        <span>{movementLabel(m, exercises)}</span>
                        <strong>{resultText(m, p.results?.[m.id])}</strong>
                      </div>
                    ))}
                    {p.session_rpe != null && (
                      <p>
                        수업 전체 RPE <strong>{p.session_rpe}/10</strong>
                      </p>
                    )}
                    {p.status === "planned" && (
                      <p className="g-muted">
                        입장하지 않은 수업이에요. 참여했다면 코치에게 확인해
                        주세요.
                      </p>
                    )}
                    {p.finalized && (
                      <p className="g-muted">코치가 확정한 기록이에요.</p>
                    )}
                    {canEdit && (
                      <div className="g-actions">
                        <button
                          className="g-primary"
                          onClick={() => setEditing(p)}
                        >
                          기록 입력
                        </button>
                      </div>
                    )}
                    {p.status === "active" && c.status !== "cancelled" && (
                      <button
                        className="g-text-button"
                        disabled={busy}
                        onClick={() => {
                          if (
                            confirm(
                              "완료하지 않고 운동을 중단할까요? 입력한 기록은 보관돼요.",
                            )
                          )
                            act(
                              () => saveParticipant(p, { status: "left" }),
                              "중도 종료로 기록했어요.",
                            );
                        }}
                      >
                        중도 종료
                      </button>
                    )}
                  </section>
                </>
              )}
              {!c.description?.startsWith("ATHLETE  /  W") && <>
              {p &&
                ["active", "completed"].includes(p.status) &&
                c.status !== "cancelled" && (
                  <>
                    {!sweat && <Recommendations
                      participant={p}
                      c={c}
                      exercises={exercises}
                    />}
                    {!sweat && ["open", "live"].includes(c.status) && (
                      <p className="g-auto-flow">
                        추천 중량을 확인하고 운동하세요. 운동을 마치면 마지막 세트만
                        기록해 주세요.
                      </p>
                    )}
                  </>
                )}
              <details className="g-class-context-details"><summary>이번 주 훈련 방향</summary><TrainingContext
                date={c.starts_at}
                classType={trainingClass(c)}
                label="이 수업의 위치"
              /></details>
              </>}
              <Program c={c} exercises={exercises} />

              {sweat && p && <Reports key={c.id} classId={c.id}/>}
              {sweat && <MySweatPaces classId={c.id} description={c.description} />}
              {editing && p && (!sweat && quickLifts(c).length ? <LastSetRecord participant={editing} c={c} exercises={exercises} busy={busy} error={error} onClose={() => !busy && !mandatoryRecord && setEditing(null)} onSave={async (entries) => {
                if (await act(() => rpc("group_save_last_sets", {pid:editing.id,expected_revision:editing.revision,entries}), "마지막 세트 기록을 저장했어요.")) setEditing(null);
              }} /> : <RecordEditor
                  participant={editing}
                  c={c}
                  exercises={exercises}
                  busy={busy}
                  error={error}
                  requiredCompletion={mandatoryRecord}
                  onClose={() => !busy && !mandatoryRecord && setEditing(null)}
                  onSave={async (payload) => {
                    if (
                      await act(
                        () => saveParticipant(editing, payload),
                        "운동 기록을 저장했어요.",
                      )
                    )
                      setEditing(null);
                  }}
                />
              )}
            </>
          )}
        </>
      ) : tab === "today" ? (
        <>
          <MemberCalendar
            day={day}
            onDay={setDay}
            view={view}
            onView={setView}
            classes={classes}
            records={records}
            onSelect={setSelected}
            onPrograms={() => setTab("programs")}
            loading={loading}
            minDay={minDay}
          />
        </>
      ) : tab === "programs" ? (
        <WeeklyOverview
          key={day}
          day={day}
          onDay={setDay}
          weeks={weeks}
          classes={classes}
          exercises={exercises}
          onSchedule={() => setTab("today")}
          loading={loading}
          minDay={minDay}
        />
      ) : tab === "notices" ? (
        <GroupNotices />
      ) : tab === "history" ? (
        <RecordTabs />
      ) : (
        <TrainingJourney />
      )}
    </main>
  );
}
