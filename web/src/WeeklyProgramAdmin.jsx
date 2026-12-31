import {sessions27,index27,names,title27} from './season27.mjs'
import {SeasonDesk} from './Season27.jsx'
import {RaceSettings} from './RunningHome.jsx'
import { useEffect, useRef, useState } from "react";
import {
  DEFAULT_WEEK_TYPE,
  WEEK_TYPE_OPTIONS,
  loadWeeklyProgramsFromSupabase,
  saveWeeklyProgramToSupabase,
  saveWeeklyPrograms,
} from "./data/weeklyPrograms";
import { shift } from "./runMetrics.mjs";
import { today } from "./pt/model.js";
import { periodFor } from "./pt/tracking.js";
import {
  isoWeek,
  newWeek,
  newWorkout,
  shiftedWeek,
  stableWeek,
  weekForDay,
} from "./programs/model.js";
import "./programs/Programs.css";
const clone = (value) => structuredClone(value);
const dateLabel = (day) =>
  new Intl.DateTimeFormat("ko-KR", {
    month: "long",
    day: "numeric",
    weekday: "short",
    timeZone: "Asia/Seoul",
  }).format(new Date(`${day}T12:00:00+09:00`));
const sessionTypes = ["ZONE 2", "THRESHOLD", "INTERVAL", "FARTLEK"];

function Editor({ workout, week, busy, error, onClose, onSave, onDelete }) {
  const dialog = useRef(null);
  const [draft, setDraft] = useState(() => clone(workout));
  const [label,setLabel] = useState(week.label || newWeek(workout.date, DEFAULT_WEEK_TYPE).label);
  const dirty = label !== week.label || JSON.stringify(draft) !== JSON.stringify(workout);
  const { first } = periodFor(workout.date, "week");
  useEffect(() => {
    dialog.current?.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);
  useEffect(() => {
    const guard = (e) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [dirty]);
  const close = () => {
    if (!busy && (!dirty || window.confirm("저장하지 않은 내용을 닫을까요?")))
      onClose();
  };
  const field = (name, value) => setDraft((d) => ({ ...d, [name]: value }));
  return (
    <dialog
      ref={dialog}
      className="manage program-editor-dialog"
      aria-labelledby="program-editor-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <header className="program-editor-header">
        <button
          type="button"
          onClick={close}
          disabled={busy}
          aria-label="작성창 닫기"
        >
          ‹
        </button>
        <div>
          <span>{dateLabel(draft.date || workout.date)}</span>
          <h2 id="program-editor-title">러닝 세션 작성</h2>
        </div>
      </header>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSave(draft, label.trim());
        }}
      >
        <fieldset disabled={busy}>
          {!week.workouts.length && <label>주차 이름
            <input required maxLength={80} value={label} onChange={e=>setLabel(e.target.value)} placeholder="예: 인천 HYROX 1주차"/>
          </label>}
          <label>
            프로그램 제목
            <input
              autoFocus
              required
              maxLength={120}
              value={draft.title}
              onChange={(e) => field("title", e.target.value)}
              placeholder="예: 800m 인터벌"
            />
          </label>
          <div className="program-form-pair">
            <label>
              훈련일
              <select aria-label="훈련일" value={draft.date} onChange={e=>field("date", e.target.value)}>
                {Array.from({length:7},(_,i)=>shift(first,i)).map(d=><option key={d} value={d}>{dateLabel(d)}</option>)}
              </select>
            </label>
            <label>
              세션 종류
              <select
                aria-label="세션 종류"
                value={draft.sessionType}
                onChange={(e) => field("sessionType", e.target.value)}
              >
                {draft.sessionType && !sessionTypes.includes(draft.sessionType) && <option disabled value={draft.sessionType}>{draft.sessionType} (기존)</option>}
                {sessionTypes.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
          </div>
          <label>
            목표 RPE
            <input
              value={draft.targetRpe || ""}
              onChange={(e) => field("targetRpe", e.target.value)}
              placeholder="예: 7–8"
            />
          </label>
          {(draft.sections || []).map((section, i) => (
            <label key={i}>
              {section.title}
              <textarea
                aria-label={section.title}
                rows={section.title === "MAIN" ? 6 : 3}
                value={(section.items || []).join("\n")}
                placeholder="운동 내용을 자유롭게 작성하세요"
                onChange={(e) =>
                  field(
                    "sections",
                    draft.sections.map((s, j) =>
                      i === j ? { ...s, items: e.target.value.split("\n") } : s,
                    ),
                  )
                }
              />
            </label>
          ))}
          <details className="program-options">
            <summary>추가 정보</summary>
            <div>

              <label>
                훈련 목적
                <input
                  value={draft.subtitle || ""}
                  onChange={(e) => field("subtitle", e.target.value)}
                />
              </label>
              <label>
                요약 설명
                <input
                  value={draft.description || ""}
                  onChange={(e) => field("description", e.target.value)}
                />
              </label>
              {onDelete && (
                <button
                  type="button"
                  className="program-delete"
                  onClick={onDelete}
                >
                  프로그램 삭제
                </button>
              )}
            </div>
          </details>
          {week.published && (
            <p className="program-caption">
              공개 중인 주차입니다. 저장하면 회원 화면에도 반영됩니다.
            </p>
          )}
        </fieldset>
        {error && (
          <p className="error-banner" role="alert">
            {error}
          </p>
        )}
        <footer className="program-editor-footer">
          <button className="primary" disabled={busy}>
            {busy ? "저장 중…" : "저장"}
          </button>
        </footer>
      </form>
    </dialog>
  );
}

export default function WeeklyProgramAdmin() {
  const [programs, setPrograms] = useState([]),
    [day, setDay] = useState(today()),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [editor, setEditor] = useState(null),
    [version, setVersion] = useState(0);
  const lock = useRef(false);
  useEffect(() => {
    let live = true;
    setLoading(true);
    setError("");
    loadWeeklyProgramsFromSupabase()
      .then((data) => {
        if (live) setPrograms(data.map(stableWeek));
      })
      .catch(() => {
        if (live) setError("프로그램을 불러오지 못했어요. 다시 시도해 주세요.");
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [version]);
  const [rules,setRules]=useState([])
  const [manual,setManual]=useState(false)
  const [level,setLevel]=useState(3)
  const [freq,setFreq]=useState(4)
  const week = weekForDay(programs, day);
  const runs = (week?.workouts || []).filter(x=>x.category==="RUN");
  const period = periodFor(day, "week");
  const approved=rules.find(r=>r.active&&r.monday===period.first)
  const season=approved&&!manual
  const preview=season?sessions27(index27(day),{freq,preview:level,experienced:true},approved):[]
  const days = Array.from({length:7},(_,i)=>shift(period.first,i));
  const jump = value => {
    if (!value || busy) return;
    setManual(false);setDay(value);
    setError("");
    setMessage("");
  };
  function edit(date, workout) {
    setError("");
    setMessage("");
    setEditor({
      week: clone(week || newWeek(date, DEFAULT_WEEK_TYPE)),
      workout: workout ? clone(workout) : newWorkout(date),
      existing: !!workout,
    });
  }
  async function persist(value, notice) {
    if (lock.current) return null;
    lock.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const saved = stableWeek(await saveWeeklyProgramToSupabase(value));
      const next = programs.some((w) => w.weekId === saved.weekId)
        ? programs.map((w) => (w.weekId === saved.weekId ? saved : w))
        : [...programs, saved];
      setPrograms(next);
      try {
        saveWeeklyPrograms(next);
      } catch {
        /* The server save succeeded; browser storage is only a cache. */
      }
      setMessage(notice);
      return saved;
    } catch (e) {
      setError(`저장하지 못했어요. ${e.message || "다시 시도해 주세요."}`);
      return null;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function saveWorkout(draft, label) {
    if (!label) { setError("주차 이름을 입력해 주세요."); return; }
    if (!draft.title.trim()) {
      setError("프로그램 제목을 입력해 주세요.");
      return;
    }
    if (
      periodFor(draft.date, "week").first !==
      periodFor(editor.workout.date, "week").first
    ) {
      setError("선택한 주 안에서 날짜를 변경해 주세요.");
      return;
    }
    const parent = editor.week;
    if (parent.published && !String(draft.targetRpe || "").trim()) {
      setError("공개 프로그램의 목표 RPE를 입력해 주세요.");
      return;
    }
    // Keep original IDs and trainer metadata so existing attendance stays attached.
    const next = {
      ...parent,
      label,
      workouts: editor.existing
        ? parent.workouts.map((w) =>
            w.sessionId === draft.sessionId ? draft : w,
          )
        : [...parent.workouts, draft],
    };
    if (await persist(next, "프로그램을 저장했어요.")) {
      setEditor(null);
      setDay(draft.date);
    }
  }
  async function removeWorkout() {
    if (!window.confirm("이 프로그램을 삭제할까요?")) return;
    const next = {
      ...editor.week,
      workouts: editor.week.workouts.filter(
        (w) => w.sessionId !== editor.workout.sessionId,
      ),
    };
    if (!next.workouts.length) next.published = false;
    if (await persist(next, "프로그램을 삭제했어요.")) setEditor(null);
  }
  async function publish() {
    if (!week || busy) return;
    if (!week.published) {
      const invalid = runs.find(
        (w) => !w.title?.trim() || !String(w.targetRpe || "").trim(),
      );
      if (!runs.length) {
        setError("프로그램을 먼저 작성해 주세요.");
        return;
      }
      if (invalid) {
        setError(
          `${dateLabel(invalid.date)} · ${invalid.title || "프로그램"}의 제목과 목표 RPE를 입력해 주세요.`,
        );
        return;
      }
    }
    if (
      !window.confirm(
        week.published
          ? "이 주의 전체 프로그램 공개를 중지할까요?"
          : "이 주의 전체 프로그램을 회원에게 공개할까요?",
      )
    )
      return;
    await persist(
      { ...week, published: !week.published },
      week.published ? "공개를 중지했어요." : "선택한 주의 프로그램을 공개했어요.",
    );
  }
  async function copyNext() {
    if (!runs.length) return;
    const copy = shiftedWeek({...week,workouts:runs});
    if (weekForDay(programs, copy.workouts[0].date)) {
      setError(
        "다음 주에 이미 프로그램이 있어요. 기존 프로그램을 확인해 주세요.",
      );
      return;
    }
    if (await persist(copy, "다음 주에 비공개로 복사했어요."))
      setDay(copy.workouts[0].date);
  }
  return (
    <section
      className="pt simple-pt program-manager"
      aria-label="주차별 러닝 프로그램"
    >
      <div className="program-heading">
        <h2>러닝 트레이닝</h2>
        <button type="button" disabled={busy} onClick={() => jump(today())}>
          이번 주
        </button>
      </div>
      <RaceSettings/>
      <SeasonDesk onWeeks={(rows,focus)=>{
        setRules(rows)
        if(focus){setError("");setMessage("");setManual(false);setDay(focus);setLevel(3);setFreq(4)}
      }}/>
      {approved&&<div className="weekMode27">
        <button aria-pressed={!manual} onClick={()=>setManual(false)}>인천 HYROX · 공개</button>
        <button aria-pressed={manual} onClick={()=>setManual(true)}>수동 편성</button>
      </div>}
      {loading ? (
        <p role="status" className="program-caption">
          프로그램을 불러오고 있어요.
        </p>
      ) : (
        <>
          {error && !editor && (
            <p role="alert" className="error-banner">
              {error}
              <button onClick={() => setVersion((v) => v + 1)}>
                다시 불러오기
              </button>
            </p>
          )}
          {message && (
            <p role="status" className="success-banner">
              {message}
            </p>
          )}
          <div className="program-week-layout">
            <section className="program-day-panel">
              <header className="run-week-heading">
                <button disabled={busy} aria-label="이전 주" onClick={()=>jump(shift(period.first,-7))}>‹</button>
                <div>
                  <strong>{isoWeek(day).replace("-W","년 ")}주차</strong>
                  <span>{period.first.replaceAll("-",".")} – {period.last.slice(5).replace("-",".")}</span>
                  <input type="date" aria-label="주차 이동" value={day} disabled={busy} onChange={e=>jump(e.target.value)}/>
                </div>
                <button disabled={busy} aria-label="다음 주" onClick={()=>jump(shift(period.first,7))}>›</button>
              </header>
              {season&&<div className="filter27">
                <select aria-label="공개 레벨" value={level} onChange={e=>setLevel(+e.target.value)}>{names.map((name,i)=><option key={i} value={i}>{name}</option>)}</select>
                <select aria-label="공개 횟수" value={freq} onChange={e=>setFreq(+e.target.value)}>{[2,3,4].map(n=><option key={n} value={n}>주 {n}회</option>)}</select>
              </div>}
              <div className="run-week-rows">
                {days.map((date,i)=>{
                  const sessions=(season?preview:runs).filter(w=>w.date===date);
                  return <div key={date} className={season?"run-day-row approved27":"run-day-row"}>
                    <div><strong>{"월화수목금토일"[i]}</strong><small>{date.slice(5).replace("-",".")}</small></div>
                    <div>{sessions.length ? sessions.map(w=>season?<details key={w.sessionId}><summary>{w.title}<small>{w.target}</small></summary>{w.sections.map(s=><div key={s.title}><b>{s.title}</b>{s.items.map((line,j)=><p key={j}>{line}</p>)}</div>)}</details>:
                      <button key={w.sessionId} className="run-edit" disabled={busy} onClick={()=>edit(date,w)}>
                        <small>{w.sessionType}{w.targetRpe ? " · RPE "+w.targetRpe : ""}</small>
                        <strong>{w.title}</strong>
                      </button>) : <span>—</span>}</div>
                    {!season&&<button className="run-add" aria-label={dateLabel(date)+" 세션 추가"} disabled={busy} onClick={()=>edit(date)}>＋</button>}
                  </div>
                })}
              </div>
            </section>
            <section className="program-day-panel">
              {season?<div className="approvedInfo27"><strong>{title27(index27(day))} · 공개 중</strong><p>{approved.cue}</p><small>시즌 참여 승인 후 개인별 일정이 표시됩니다.</small></div>:<>
              {week?.label && <h3 className="run-week-name">{week.label}</h3>}
              <div className="program-week-summary">
                <div>
                  <strong>
                    주간 세션
                  </strong>
                  <span>
                    {runs.length || 0}개 ·{" "}
                    {week?.published ? "공개 중" : "비공개"}
                  </span>
                </div>
                {!!runs.length && (
                  <button disabled={busy} onClick={publish}>
                    {week.published ? "공개 중지" : "주차 공개"}
                  </button>
                )}
              </div>
              {!!runs.length && <button type="button" disabled={busy} onClick={copyNext}>다음 주로 복사</button>}
              {week && (
                <details className="program-options" key={week.weekId}>
                  <summary>주차 설정</summary>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const f = new FormData(e.currentTarget);
                      await persist(
                        {
                          ...week,
                          label: f.get("label").trim(),
                          weekType: f.get("type"),
                        },
                        "주간 설정을 저장했어요.",
                      );
                    }}
                  >
                    <fieldset disabled={busy}>
                      <label>
                        주차 이름
                        <input
                          name="label"
                          required
                          maxLength={80}
                          pattern=".*\S.*"
                          defaultValue={week.label}
                        />
                      </label>
                      <label>
                        주간 유형
                        <select name="type" defaultValue={week.weekType}>
                          {WEEK_TYPE_OPTIONS.map((o) => (
                            <option key={o.value} value={o.value}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <button>설정 저장</button>

                    </fieldset>
                  </form>
                </details>
              )}
            </>}
            </section>
          </div>
        </>
      )}
      {editor && (
        <Editor
          workout={editor.workout}
          week={editor.week}
          busy={busy}
          error={error}
          onClose={() => {
            setEditor(null);
            setError("");
          }}
          onSave={saveWorkout}
          onDelete={editor.existing ? removeWorkout : null}
        />
      )}
    </section>
  );
}
