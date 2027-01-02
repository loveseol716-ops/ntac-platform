import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "./lib/supabase.js";
import { checked } from "./pt/api.js";
import { today } from "./pt/model.js";
import ProfileDialog from "./ProfileDialog.jsx";
import SeasonMembers27, { loadMemberData } from "./SeasonMembers27.jsx";
import MemberDirectory from "./management/MemberDirectory.jsx";
import DeleteMemberDialog from "./management/DeleteMemberDialog.jsx";
import {
  SERVICES,
  memberServiceState,
  serviceLabels,
} from "./management/memberServices.js";
import { currentBalance } from "./pt/passes.js";
import PTAdmin from "./pt/PTAdmin.jsx";
import CoachCalendar from "./pt/CoachCalendar.jsx";
import "./management/Management.css";
import { REVIEWER_PROGRAMS } from "./reviewerProgress.js";
const GroupAdmin = lazy(() => import("./groups/GroupAdmin.jsx"));
const WeeklyProgramAdmin = lazy(() => import("./WeeklyProgramAdmin.jsx"));
const RunningHub = lazy(() => import("./RunningHub.jsx"));
const ReviewerAdmin = lazy(() => import("./ReviewerAdmin.jsx"));
const DEFAULT_REVIEWER_START = "2027-01-04";
const DEFAULT_REVIEWER_END = "2027-03-28";
const AdminAccessManagement = lazy(() => import("./AdminAccessManagement.jsx"));
const isStaff = (p) => ["owner", "admin", "coach"].includes(p?.role);
function getPTStats(member, packages, sessions) {
  const completed = sessions
    .filter((s) => s.member_id === member.id && s.status === "completed")
    .sort((a, b) => b.session_date.localeCompare(a.session_date));
  const packs = packages.filter((p) => p.member_id === member.id);
  const next = sessions
    .filter(
      (s) =>
        s.member_id === member.id &&
        s.status === "scheduled" &&
        s.session_date >= today(),
    )
    .sort((a, b) =>
      `${a.session_date} ${a.start_time}`.localeCompare(
        `${b.session_date} ${b.start_time}`,
      ),
    )[0];
  return {
    used: completed.length,
    remaining: currentBalance(packs, sessions),
    last: completed[0]?.session_date,
    next,
    packs: packs.length,
  };
}
function Modal({ title, onClose, children, className = "" }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog className={`manage member-dialog ${className}`} aria-label={title} ref={ref} onCancel={onClose}>
      <div className="section-heading">
        <h2>{title}</h2>
        <button onClick={onClose} aria-label="닫기">
          닫기
        </button>
      </div>
      {children}
    </dialog>
  );
}
export default function CoachAdminPage({
  profile: initialProfile,
  onClose,
  onServicesChanged,
  initialArea = "pt",
}) {
  const [profile, setProfile] = useState(initialProfile),
    [tab, setTab] = useState(initialArea),
    [ntacTab, setNtacTab] = useState("members");
  const [profiles, setProfiles] = useState([]),
    [members, setMembers] = useState([]),
    [groupMembers, setGroupMembers] = useState([]),
    [reviewerEnrollments, setReviewerEnrollments] = useState([]),
    [packages, setPackages] = useState([]),
    [sessions, setSessions] = useState([]);
  const [deleting, setDeleting] = useState(null);
  const [seasonRoster, setSeasonRoster] = useState(null),
    [seasonError, setSeasonError] = useState(""),
    [trainingMember, setTrainingMember] = useState(null);
  const [query, setQuery] = useState(""),
    [coachFilter, setCoachFilter] = useState("all"),
    [registering, setRegistering] = useState(false),
    [registrationQuery, setRegistrationQuery] = useState(""),
    [selected, setSelected] = useState(null);
  const [selectedDate, setSelectedDate] = useState(today()),
    [startNew, setStartNew] = useState(false);
  const [editing, setEditing] = useState(null),
    [profileEditing, setProfileEditing] = useState(null),
    [service, setService] = useState({}),
    [coach, setCoach] = useState(""),
    [ptCoach, setPTCoach] = useState("");
  const [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [version, setVersion] = useState(0);
  const lock = useRef(false),
    admin = ["owner", "admin"].includes(profile?.role);
  useEffect(() => {
    let live = true;
    setLoading(true);
    setError("");
    (async () => {
      let p = initialProfile;
      if (!p) {
        const { data } = await supabase.auth.getUser();
        p = await checked(
          supabase.from("profiles").select("*").eq("id", data.user.id).single(),
        );
      }
      if (!isStaff(p)) throw Error("관리 권한이 없습니다.");
      const [ps, ms, pk, ss, gs, rs] = await Promise.all([
        checked(
          supabase
            .from("profiles")
            .select(
              "id,full_name,email,phone,role,ntac_enabled,assigned_coach_id,coach_name",
            )
            .is("deleted_at", null)
            .order("full_name"),
        ),
        checked(supabase.from("pt_members").select("*")),
        checked(supabase.from("pt_packages").select("*")),
        checked(
          supabase
            .from("pt_sessions")
            .select(
              "id,member_id,package_id,session_date,start_time,status,title,coach_id,duration_minutes",
            )
            .order("session_date", { ascending: false }),
        ),
        ["owner", "admin"].includes(p.role)
          ? checked(supabase.from("group_members").select("user_id,active"))
          : Promise.resolve([]),
        ["owner", "admin"].includes(p.role)
          ? checked(supabase.from("reviewer_enrollments").select("*"))
          : Promise.resolve([]),
      ]);
      if (live) {
        setProfile(p);
        setProfiles(ps);
        setMembers(ms);
        setGroupMembers(gs);
        setReviewerEnrollments(rs);
        setPackages(pk);
        setSessions(ss);
      }
    })()
      .catch((e) => {
        if (live) setError(e.message);
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [initialProfile, version]);
  useEffect(() => {
    const refresh = () => setVersion((v) => v + 1),
      timer = setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  const ownerMemberView = profile?.role === "owner" && tab === "ntac" && ntacTab === "members";
  useEffect(() => {
    if (!ownerMemberView) {
      setSeasonRoster(null);
      setTrainingMember(null);
      setSeasonError("");
      return;
    }
    let live = true;
    setSeasonError("");
    loadMemberData()
      .then(data => { if (live) setSeasonRoster(data); })
      .catch(() => { if (live) setSeasonError("시즌 참여 현황을 불러오지 못했습니다. 새로고침해 주세요."); });
    return () => { live = false; };
  }, [ownerMemberView, profile?.id, version]);
  const seasonPeople = useMemo(() => new Map((seasonRoster?.roster || []).map(p => [p.uid, p])), [seasonRoster]);
  const coaches = profiles.filter(isStaff);
  const rows = useMemo(
    () =>
      profiles.map((p) => {
        const m = members.find((m) => m.profile_id === p.id);
        return {
          p,
          m,
          services: memberServiceState(
            p,
            m,
            groupMembers.find((g) => g.user_id === p.id),
            reviewerEnrollments.find((r) => r.user_id === p.id),
          ),
          stats: m ? getPTStats(m, packages, sessions) : null,
        };
      }),
    [profiles, members, packages, sessions, groupMembers, reviewerEnrollments],
  );
  const filtered = rows.filter(({ p, m }) => {
    if (tab === "pt" && !m?.active) return false;
    if (tab === "ntac" && !p.ntac_enabled && !(ownerMemberView && seasonPeople.get(p.id)?.status === "pending")) return false;
    if (
      query &&
      !`${p.full_name} ${p.email} ${p.phone || ""}`
        .toLowerCase()
        .includes(query.toLowerCase())
    )
      return false;
    if (
      tab==="pt" && coachFilter !== "all" &&
      ((tab === "pt" ? m?.coach_id : p.assigned_coach_id) || "none") !==
        coachFilter
    )
      return false;
    return true;
  });
  function edit(p, m) {
    const state = memberServiceState(
      p,
      m,
      groupMembers.find((g) => g.user_id === p.id),
      reviewerEnrollments.find((r) => r.user_id === p.id),
    );
    setEditing({ ...p, expected_state: state });
    setService(state);
    setCoach(p.assigned_coach_id || "");
    setPTCoach(m?.coach_id || "");
    setError("");
  }
  async function save(e) {
    e.preventDefault();
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await checked(
        supabase.rpc("set_member_services_v4", {
          target_id: editing.id,
          enable_ntac: service.ntac,
          enable_pt: service.pt,
          enable_group: service.group,
          enable_reviewer: service.reviewer,
          reviewer_program_id: service.reviewer_program_id || REVIEWER_PROGRAMS[0].id,
          reviewer_starts_on: service.reviewer_starts_on || DEFAULT_REVIEWER_START,
          reviewer_ends_on: service.reviewer_ends_on || DEFAULT_REVIEWER_END,
          expected_state: editing.expected_state,
          ntac_coach_id: coach || null,
          pt_coach_id: ptCoach || null,
        }),
      );
      setEditing(null);
      setMessage(
        "이용 서비스를 저장했어요. 각 서비스의 회원 목록에도 반영됩니다.",
      );
      setVersion((v) => v + 1);
      onServicesChanged?.();
    } catch (e) {
      setError(e.message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  if (selected)
    return (
      <div className="manage management-layout">
        <button
          className="back-link"
          onClick={() => {
            setSelected(null);
            setVersion((v) => v + 1);
          }}
        >
          PT 목록으로
        </button>
        <PTAdmin
          initialMemberId={selected}
          isAdmin={admin}
          initialDate={selectedDate}
          startNew={startNew}
        />
      </div>
    );
  return (
    <main className="manage management-layout">
      {deleting && <DeleteMemberDialog member={deleting} onClose={() => setDeleting(null)} onDeleted={() => {
        setProfiles((rows) => rows.filter((p) => p.id !== deleting.id));
        setDeleting(null); setVersion((v) => v + 1); setMessage("회원 계정을 삭제했어요. 로그인과 모든 서비스 이용이 차단됐어요.");
      }} />}
      {profileEditing && (
        <ProfileDialog
          targetId={profileEditing}
          isAdmin
          onClose={() => setProfileEditing(null)}
          onSaved={() => setVersion((v) => v + 1)}
        />
      )}
      <header className="workspace-heading">
        <div>
          <p className="eyebrow">{admin ? "COACH WORKSPACE" : "MY MEMBERS"}</p>
          <h1>
            {tab === "members"
              ? "회원 통합 관리"
              : tab === "pt"
                ? "PT 관리"
                : tab === "ntac"
                  ? "NTAC 관리"
                  : tab === "group"
                    ? "그룹수업 관리"
                    : tab === "reviewers"
                      ? "리뷰어 활동 현황"
                      : "운영 설정"}
          </h1>
          <p className="workspace-description">
            {tab === "members"
              ? "전체 회원의 이용 서비스와 계정 정보를 한곳에서 관리하세요."
              : tab === "pt"
                ? "개인 수업 일정과 회원별 횟수권을 관리하세요."
                : tab === "ntac"
                  ? "러닝 훈련을 편성하고 회원별 훈련 현황과 러닝 통계를 확인하세요."
                  : tab === "group"
                    ? "수업 참여와 추천 중량을 확인하고, 수업 후 기록을 남기세요."
                    : tab === "reviewers"
                      ? "리뷰어별 출석과 게시물 등록 진행 상황을 확인하세요."
                      : "코치 계정과 관리자 권한을 설정하세요."}
          </p>
        </div>
        <div className="button-row">
          {onClose && <button onClick={onClose}>닫기</button>}
          <button disabled={loading} onClick={() => setVersion((v) => v + 1)}>
            새로고침
          </button>
        </div>
      </header>
      <nav className="workspace-tabs" aria-label="관리 메뉴">
        {[
          ...(admin ? [["members", "회원 통합 관리"]] : []),
          ["pt", "PT 관리"],
          ["group", "그룹수업"],
          ...(!admin ? [["ntac","러닝 통계"]] : []),
          ...(admin
            ? [
                ["ntac", "NTAC 관리"],
                ["reviewers", "리뷰어 활동"],
                ["staff", "운영 설정"],
              ]
            : []),
        ].map(([id, label]) => (
          <button
            key={id}
            className={tab === id ? "selected" : ""}
            aria-pressed={tab === id}
            onClick={() => {
              setTab(id);
              setCoachFilter("all");
              setMessage("");
              setError("");
              setQuery("");
            }}
          >
            {label}
          </button>
        ))}
      </nav>
      {error && !editing && (
        <p className="error-banner" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="success-banner" role="status">
          {message}
        </p>
      )}
      {loading && <p role="status">최신 기록을 확인하고 있어요.</p>}
      {tab === "members" && admin && (
        <MemberDirectory
          rows={rows}
          coaches={coaches}
          loading={loading}
          onAssign={edit}
          onProfile={setProfileEditing}
          onDelete={setDeleting}
        />
      )}
      {tab === "reviewers" && admin && (
        <Suspense fallback={<p>리뷰어 활동 현황을 불러오는 중...</p>}>
          <ReviewerAdmin key={version} profiles={profiles} />
        </Suspense>
      )}
      {tab === "group" && profile && (
        <Suspense fallback={<p>그룹수업을 불러오고 있어요.</p>}>
          <GroupAdmin
            profile={profile}
            onManageMembers={() => {
              setTab("members");
              setVersion((v) => v + 1);
            }}
          />
        </Suspense>
      )}
      {tab === "pt" && profile && (
        <CoachCalendar
          profile={profile}
          coaches={coaches}
          sessions={sessions}
          members={members}
          profiles={profiles}
          onSelect={(id, date, newSession = false) => {
            setSelectedDate(date);
            setStartNew(newSession);
            setSelected(id);
          }}
        />
      )}
      {tab === "ntac" && admin && (
        <nav className="sub-tabs" aria-label="NTAC 관리 메뉴">
          {[
            ["members", "NTAC 회원"],
            ["programs", "러닝 트레이닝"],
            ["running", "러닝 통계"],
          ].map(([id, label]) => (
            <button
              key={id}
              className={ntacTab === id ? "selected" : ""}
              onClick={() => setNtacTab(id)}
            >
              {label}
            </button>
          ))}
        </nav>
      )}
      {(tab === "pt" || (tab === "ntac" && admin && ntacTab === "members")) && (
        <section
          className={`surface member-roster ${tab === "ntac" ? "ntac-roster" : ""}`}
        >
          <div className="section-heading">
            <h2>
              {tab === "pt" ? "PT 회원" : "NTAC 회원"}{" "}
              <span className="muted">{filtered.length}</span>
            </h2>
            {admin && (
              <button
                onClick={() => {
                  setRegistrationQuery("");
                  setRegistering(true);
                }}
              >
                {tab === "pt" ? "PT 회원 등록" : "NTAC 회원 등록"}
              </button>
            )}
          </div>
          <div className="filter-row">
            <label className="search-field">
              <span className="sr-only">회원 검색</span>
              <input
                placeholder="이름 · 연락처 · 이메일 검색"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            {admin && tab==="pt" && (
              <label>
                <span className="sr-only">담당 코치 필터</span>
                <select
                  value={coachFilter}
                  onChange={(e) => setCoachFilter(e.target.value)}
                >
                  <option value="all">모든 코치</option>
                  <option value="none">코치 미배정</option>
                  {coaches.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.full_name || c.email}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          {ownerMemberView && seasonError && <p className="error-banner" role="alert">{seasonError}</p>}
          <div className="roster-head">
            <span>회원</span>
            {tab==="pt"&&<span>담당 코치</span>}
            {tab === "pt" && (
              <>
                <span>최근 출석</span>
                <span>PT 잔여</span>
              </>
            )}
            <span>관리</span>
          </div>
          <div className="roster-list">
            {filtered.map(({ p, m, services, stats }) => (
              <article key={p.id} className="roster-row">
                <div className="member-identity">
                  <strong>{p.full_name || "이름 없음"}</strong>
                  <span className="muted">
                    {serviceLabels(services).join(" · ") || "서비스 미지정"}
                    {isStaff(p)
                      ? ` · ${{ owner: "대표", admin: "관리자", coach: "코치" }[p.role]}`
                      : ""}
                  </span>
                  {ownerMemberView && seasonRoster && seasonPeople.has(p.id) && (
                    <small className="muted">{seasonPeople.get(p.id).status === "pending" ? "인천 HYROX · 승인 대기" : `인천 HYROX · ${seasonPeople.get(p.id).latest?.applied || "설정 없음"} · 주 ${seasonPeople.get(p.id).latest?.freq || "–"}회${seasonPeople.get(p.id).latest?.setupReviewRequired ? " · 초기 설정 재확인 필요" : ""}`}</small>
                  )}
                </div>
                {tab==="pt"&&<div data-label="담당 코치">{coaches.find(c=>c.id===m?.coach_id)?.full_name || "미배정"}</div>}
                {tab === "pt" && (
                  <>
                    <div data-label="최근 출석">
                      {stats?.last || "기록 없음"}
                    </div>
                    <div data-label="PT 잔여">
                      <strong
                        className={stats?.remaining <= 2 ? "low-balance" : ""}
                      >
                        {stats?.packs ? `${stats.remaining}회` : "—"}
                      </strong>
                      {stats?.packs > 0 && (
                        <small className="muted">
                          누적 {stats.used}회 출석
                        </small>
                      )}
                    </div>
                  </>
                )}
                <div className="button-row">
                  {tab === "pt" && m?.active && (
                    <button
                      className="primary"
                      onClick={() => {
                        setSelectedDate(today());
                        setStartNew(false);
                        setSelected(m.id);
                      }}
                    >
                      수업 관리
                    </button>
                  )}
                  {ownerMemberView && (
                    <button className="primary" disabled={!seasonRoster} onClick={() => setTrainingMember(p.id)}>
                      개인 훈련 현황
                    </button>
                  )}
                  {admin && (
                    <>
                      <button onClick={() => setProfileEditing(p.id)}>
                        프로필
                      </button>
                      <button onClick={() => edit(p, m)}>배정</button>
                    </>
                  )}
                </div>
              </article>
            ))}
          </div>
          {!filtered.length && !loading && (
            <p className="empty-inline">조건에 맞는 회원이 없습니다.</p>
          )}
        </section>
      )}
      {ownerMemberView && trainingMember && seasonRoster && (
        <Modal title="개인 훈련 현황" className="season-member-dialog" onClose={() => setTrainingMember(null)}>
          <SeasonMembers27 key={trainingMember} uid={trainingMember} snapshot={seasonRoster} />
        </Modal>
      )}
      {tab === "ntac" && profile && (!admin || ntacTab==="running") && (
        <Suspense fallback={<p>불러오는 중...</p>}><RunningHub profile={profile} mode="coach"/></Suspense>
      )}
      {tab === "ntac" && ntacTab === "programs" && admin && (
        <section className="program-workspace">
          <div>
            <Suspense fallback={<p>불러오는 중...</p>}>
              <WeeklyProgramAdmin />
            </Suspense>
          </div>
        </section>
      )}
      {tab === "staff" && admin && (
        <>
          <section className="surface">
            <h2>등록된 코치</h2>
            <p className="muted">
              코치는 배정된 PT 회원의 수업과 운동 기록을 관리합니다. 회원 배정은
              관리자만 할 수 있습니다.
            </p>
            {coaches.map((c) => (
              <div className="staff-row" key={c.id}>
                <strong>{c.full_name || c.email}</strong>
                <span>
                  {c.role === "owner"
                    ? "대표"
                    : c.role === "admin"
                      ? "관리자"
                      : "코치"}
                </span>
                <span>
                  {
                    members.filter((m) => m.active && m.coach_id === c.id)
                      .length
                  }
                  명 담당
                </span>
              </div>
            ))}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (busy) return;
                const f = new FormData(e.currentTarget);
                setBusy(true);
                setError("");
                try {
                  await checked(
                    supabase.rpc("register_pt_coach", {
                      target_id: f.get("coach"),
                    }),
                  );
                  setVersion((v) => v + 1);
                  setMessage(
                    "코치로 등록했어요. PT 관리에서 회원을 배정하세요.",
                  );
                } catch (e) {
                  setError(e.message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              <div className="filter-row">
                <label>
                  코치로 등록할 계정
                  <select name="coach" required>
                    <option value="">가입된 계정 선택</option>
                    {profiles
                      .filter((p) => p.role === "member")
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.full_name} · {p.email}
                        </option>
                      ))}
                  </select>
                </label>
                <button disabled={busy}>코치 등록</button>
              </div>
            </form>
          </section>
          {profile.role === "owner" && (
            <details className="surface">
              <summary>관리자 권한 설정</summary>
              <Suspense fallback={<p>불러오는 중...</p>}>
                <AdminAccessManagement />
              </Suspense>
            </details>
          )}
        </>
      )}
      {registering && (
        <Modal
          title={tab === "pt" ? "PT 회원 등록" : "NTAC 회원 등록"}
          onClose={() => setRegistering(false)}
        >
          <p className="muted">
            가입된 계정을 선택해 이용 프로그램과 코치를 배정하세요.
          </p>
          <label>
            가입 회원 검색
            <input
              value={registrationQuery}
              onChange={(e) => setRegistrationQuery(e.target.value)}
              placeholder="이름 · 연락처 · 이메일"
            />
          </label>
          <div className="registration-list">
            {rows
              .filter(
                ({ p, m }) =>
                  (tab === "pt" ? !m?.active : !p.ntac_enabled) &&
                  `${p.full_name} ${p.email} ${p.phone || ""}`
                    .toLowerCase()
                    .includes(registrationQuery.toLowerCase()),
              )
              .map(({ p, m }) => (
                <button
                  key={p.id}
                  onClick={() => {
                    edit(p, m);
                    setService((state) => ({ ...state, [tab]: true }));
                    setRegistering(false);
                  }}
                >
                  <strong>{p.full_name || "이름 없음"}</strong>
                  <span>{p.email}</span>
                </button>
              ))}
          </div>
          <p className="muted">
            목록에 없는 회원은 먼저 회원 가입을 진행해 주세요.
          </p>
        </Modal>
      )}
      {editing && (
        <Modal
          title={`${editing.full_name || "회원"} 배정`}
          onClose={() => {
            if (!busy) setEditing(null);
          }}
        >
          <form onSubmit={save}>
            <fieldset disabled={busy}>
              <p className="muted">
                이용할 서비스를 모두 선택하세요. 선택하지 않으면 서비스 미지정
                상태로 관리돼요.
              </p>
              <div className="service-choices">
                {SERVICES.map((s) => (
                  <label
                    className={`service-choice ${service[s.id] ? "enabled" : ""}`}
                    key={s.id}
                  >
                    <input
                      type="checkbox"
                      checked={service[s.id]}
                      disabled={busy || (s.id === "group" && service.reviewer)}
                      onChange={(e) =>
                        setService((current) => ({
                          ...current,
                          [s.id]: e.target.checked,
                          ...(s.id === "reviewer" && e.target.checked
                            ? { group: true }
                            : {}),
                        }))
                      }
                    />
                    <span>
                      <strong>{s.label} 이용</strong>
                      <small>{s.description}</small>
                    </span>
                  </label>
                ))}
              </div>
              {service.reviewer && (
                <div className="reviewer-service-fields">
                  <label>
                    리뷰어 참여 프로그램
                    <select
                      required
                      value={service.reviewer_program_id || REVIEWER_PROGRAMS[0].id}
                      onChange={(e) =>
                        setService({ ...service, reviewer_program_id: e.target.value })
                      }
                    >
                      {REVIEWER_PROGRAMS.map((program) => (
                        <option key={program.id} value={program.id}>{program.label}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    리뷰어 활동 시작일
                    <input
                      type="date"
                      required
                      value={service.reviewer_starts_on || DEFAULT_REVIEWER_START}
                      onChange={(e) =>
                        setService({ ...service, reviewer_starts_on: e.target.value })
                      }
                    />
                  </label>
                  <label>
                    리뷰어 활동 종료일
                    <input
                      type="date"
                      required
                      min={service.reviewer_starts_on || DEFAULT_REVIEWER_START}
                      value={service.reviewer_ends_on || DEFAULT_REVIEWER_END}
                      onChange={(e) =>
                        setService({ ...service, reviewer_ends_on: e.target.value })
                      }
                    />
                  </label>
                  <p className="muted">공식 리뷰어를 선택하면 그룹수업 이용도 자동으로 활성화됩니다.</p>
                </div>
              )}
              <label>
                PT 담당 코치
                <select
                  value={ptCoach}
                  onChange={(e) => setPTCoach(e.target.value)}
                >
                  <option value="">미배정</option>
                  {coaches.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.full_name || c.email}
                    </option>
                  ))}
                </select>
              </label>
              <p className="muted">
                그룹수업 코치는 수업별로 지정합니다. 이용 중지해도 기존 운동
                기록과 PT 횟수권은 보존됩니다. PT 횟수권은 별도로 등록합니다.
              </p>
              {error && (
                <p role="alert" className="error-banner">
                  {error}
                </p>
              )}
              <button className="primary full">
                {busy ? "저장 중..." : "배정 저장"}
              </button>
            </fieldset>
          </form>
        </Modal>
      )}
    </main>
  );
}
