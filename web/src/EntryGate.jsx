import { lazy, Suspense, useEffect, useState } from "react";
import ProfileDialog from "./ProfileDialog.jsx";
import NTACLogo from "./NTACLogo.jsx";
import AuthGate from "./AuthGate.jsx";
import PrivacyLinks from "./PrivacyLinks.jsx";
import PrivacyCenter, { PRIVACY_VERSION } from "./PrivacyCenter.jsx";
import RequiredMemberName from "./RequiredMemberName.jsx";
import { needsMemberName, normalizeMemberName } from "./management/memberIdentity.js";
import PTMember from "./pt/PTMember.jsx";
import { supabase } from "./lib/supabase.js";
import { loadWeeklyProgramsFromSupabase } from "./data/weeklyPrograms.js";
import "./management/Management.css";
const GroupMember = lazy(() => import("./groups/GroupMember.jsx"));
const ReviewerMember = lazy(() => import("./ReviewerMember.jsx"));
const App = lazy(() => import("./App.jsx"));
const Management = lazy(() => import("./CoachAdminPage.jsx"));
function availableViews(profile, ptMember, groupContext, reviewerEnrollment) {
  const views = [];
  if (["owner", "admin", "coach"].includes(profile?.role))
    views.push("management");
  if (profile?.ntac_enabled) views.push("ntac");
  if (reviewerEnrollment?.active) views.push("reviewer");
  if (ptMember?.active) views.push("pt");
  if (groupContext?.member?.active || groupContext?.has_history)
    views.push("group");
  return views;
}
export default function EntryGate() {
  const [session, setSession] = useState(undefined),
    [profile, setProfile] = useState(null),
    [ptMember, setPTMember] = useState(null),
    [groupContext, setGroupContext] = useState(null),
    [reviewerEnrollment, setReviewerEnrollment] = useState(null),
    [groupError, setGroupError] = useState("");
  const [view, setView] = useState("welcome"),
    [mode, setMode] = useState(""),
    [loading, setLoading] = useState(false),
    [error, setError] = useState(""),
    [refresh, setRefresh] = useState(0);
  const [profileOpen, setProfileOpen] = useState(false);
  const [privacyStatus, setPrivacyStatus] = useState(null), [privacyOpen, setPrivacyOpen] = useState(false);
  const [accountDeleted, setAccountDeleted] = useState(false);
  const [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(""),
    [recovery, setRecovery] = useState(
      window.location.hash.includes("type=recovery"),
    );
  useEffect(() => {
    let live = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (live) {
        setSession(data.session);
        if (error) setError(error.message);
      }
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === "SIGNED_OUT") setAccountDeleted(false);
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
    });
    return () => {
      live = false;
      subscription.unsubscribe();
    };
  }, []);
  useEffect(() => {
    let live = true;
    if (recovery || !session?.user?.id) {
      setProfile(null);
      setPTMember(null);
      setGroupContext(null);
      setReviewerEnrollment(null);
      setGroupError("");
      setMode("");
      setPrivacyStatus(null);
      return;
    }
    setLoading(true);
    setError("");
    (async () => {
      const { data: p, error: e } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", session.user.id)
        .single();
      if (e) throw e;
      const { data: privacy, error: privacyError } = await supabase.rpc("ntac_privacy_status");
      if (privacyError) throw privacyError;
      if (live) setPrivacyStatus(privacy);
      if (privacy?.enabled && !privacy.staff && (privacy.withdrawal_requested || !privacy.health_consent || privacy.policy_version !== PRIVACY_VERSION)) {
        if (live) { setProfile(p); setPTMember(null); setGroupContext(null); setReviewerEnrollment(null); setMode(""); }
        return;
      }
      if (p.deleted_at || needsMemberName(p.full_name)) {
        if (live) { setProfile(p); setAccountDeleted(!!p.deleted_at); setPTMember(null); setGroupContext(null); setMode(""); }
        return;
      }
      const { data: m, error: me } = await supabase
        .from("pt_members")
        .select("*")
        .eq("profile_id", session.user.id)
        .maybeSingle();
      if (me) throw me;
      const { data: group, error: ge } = await supabase.rpc("group_bootstrap");
      const { data: reviewer, error: re } = await supabase
        .from("reviewer_enrollments")
        .select("*")
        .eq("user_id", session.user.id)
        .eq("active", true)
        .maybeSingle();
      if (re) throw re;
      if (p.ntac_enabled || ["owner", "admin"].includes(p.role))
        await loadWeeklyProgramsFromSupabase();
      if (live) {
        setProfile(p);
        setPTMember(m);
        setGroupContext(group);
        setReviewerEnrollment(reviewer);
        setGroupError(
          ge ? "그룹수업 정보를 불러오지 못했어요. 새로고침해 주세요." : "",
        );
        const views = availableViews(p, m, group, reviewer);
        const preferred = new URLSearchParams(location.search).has("class")
          ? "group"
          : localStorage.getItem(`ntac-service:${p.id}`);
        setMode((current) =>
          views.includes(current)
            ? current
            : views.includes(preferred)
              ? preferred
              : views[0] || "",
        );
      }
    })()
      .catch((e) => {
        if (live) { setError(e.message); if (e.code === "PT403") setAccountDeleted(true); }
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [session?.user?.id, refresh, recovery]);
  useEffect(() => {
    if (recovery || !session?.user?.id) return;
    let live = true;
    const check = async () => {
      const { data, error } = await supabase.from("profiles").select("full_name,deleted_at").eq("id", session.user.id).single();
      if (!live) return;
      if (error?.code === "PT403" || data?.deleted_at) {
        setAccountDeleted(true); setPTMember(null); setGroupContext(null); setMode("");
      } else if (data && needsMemberName(data.full_name)) {
        setProfile((p) => p ? { ...p, full_name: data.full_name } : p);
      }
    };
    const timer = setInterval(check, 30000);
    window.addEventListener("focus", check);
    return () => { live = false; clearInterval(timer); window.removeEventListener("focus", check); };
  }, [session?.user?.id, recovery]);
  async function logout() {
    const { error: e } = await supabase.auth.signOut({ scope: "local" });
    if (e) setError(e.message);
    else {
      setView("welcome");
      setRecovery(false);
    }
  }
  async function signup(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const fullName = normalizeMemberName(f.get("name"));
    if (needsMemberName(fullName)) { setError("실제 이름을 2~80자로 입력해 주세요."); return; }
    if (f.get("password") !== f.get("confirm")) {
      setError("비밀번호가 일치하지 않습니다.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const { data, error: e } = await supabase.auth.signUp({
        email: f.get("email").trim(),
        password: f.get("password"),
        options: {
          emailRedirectTo: new URL(
            import.meta.env.BASE_URL,
            window.location.origin,
          ).toString(),
          data: {
            full_name: fullName,
            phone: f.get("phone"),
            signup_source: "member",
            privacy_consent: true,
          },
        },
      });
      if (e) throw e;
      if (!data.session)
        setNotice(
          "가입 확인 이메일을 보냈어요. 이메일 인증 후 로그인해 주세요.",
        );
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  // AuthGate mounts after the recovery event. Pass the already-observed mode
  // explicitly rather than waiting for Supabase to emit the event again.
  if (recovery) return <AuthGate initialRecoveryMode />;
  if (accountDeleted) return <main className="manage center-state"><h1>삭제된 계정이에요</h1><p>앱 이용이 중지되었습니다. 이용 관련 문의는 코치에게 해주세요.</p><button onClick={logout}>로그아웃</button></main>;
  if (session && profile && needsMemberName(profile.full_name)) return <RequiredMemberName onSaved={() => setRefresh((v) => v + 1)} onLogout={logout} />;
  if (session === undefined || loading)
    return (
      <div className="manage center-state">
        <span className="brand-word">
          <NTACLogo />
        </span>
        <p role="status">회원 정보를 불러오고 있어요.</p>
      </div>
    );
  if (session) {
    if (error || !profile)
      return (
        <div className="manage center-state">
          <h1>정보를 불러오지 못했어요</h1>
          <p role="alert">{error}</p>
          <button onClick={() => setRefresh((v) => v + 1)}>다시 시도</button>
          <button onClick={logout}>로그아웃</button>
        </div>
      );
    if (privacyOpen || (privacyStatus?.enabled && !privacyStatus.staff && (privacyStatus.withdrawal_requested || !privacyStatus.health_consent || privacyStatus.policy_version !== PRIVACY_VERSION))) return <main className="member-shell">
      <PrivacyCenter status={privacyStatus} onSaved={() => { setPrivacyOpen(false); setRefresh(v=>v+1); }} onLogout={logout} />
      <button onClick={()=>setProfileOpen(true)}>내 프로필 관리</button>
      {privacyOpen && <button onClick={()=>setPrivacyOpen(false)}>돌아가기</button>}
      {profileOpen && <ProfileDialog targetId={profile.id} onClose={()=>setProfileOpen(false)} onSaved={()=>setRefresh(v=>v+1)} />}
    </main>;
    const views = availableViews(profile, ptMember, groupContext, reviewerEnrollment),
      labels = {
        management: ["owner", "admin"].includes(profile.role)
          ? "관리"
          : "담당 회원",
        ntac: views.includes("management") ? "나의 NTAC" : "NTAC",
        reviewer: "활동 현황판",
        pt: "나의 PT",
        group: "그룹수업",
      };
    return (
      <div
        className={`member-shell ${mode === "management" ? "wide-shell" : mode === "group" ? "group-shell" : ""}`}
      >
        <header className="account-header">
          <a className="brand-word" href={import.meta.env.BASE_URL}>
            <NTACLogo />
          </a>
          <div className="account-actions">
            <button onClick={() => setPrivacyOpen(true)}>개인정보 관리</button>
            <button onClick={() => setProfileOpen(true)} aria-label="내 프로필">
              {profile.full_name || "회원"} <span aria-hidden="true">›</span>
            </button>
            <button onClick={logout}>로그아웃</button>
          </div>
        </header>
        {profileOpen && (
          <ProfileDialog
            targetId={profile.id}
            showGroupSettings={!!groupContext?.member}
            onClose={() => setProfileOpen(false)}
            onSaved={() => {
              supabase
                .from("profiles")
                .select("*")
                .eq("id", profile.id)
                .single()
                .then(({ data }) => {
                  if (data) setProfile(data);
                });
            }}
          />
        )}
        {views.length > 1 && (
          <nav className="service-switch" aria-label="이용 프로그램">
            {views.map((v) => (
              <button
                key={v}
                className={mode === v ? "selected" : ""}
                aria-pressed={mode === v}
                onClick={() => {
                  setMode(v);
                  localStorage.setItem(`ntac-service:${profile.id}`, v);
                  window.scrollTo(0, 0);
                }}
              >
                {labels[v]}
              </button>
            ))}
          </nav>
        )}
        {groupError && (
          <p role="alert" className="error-banner">
            {groupError}{" "}
            <button onClick={() => setRefresh((v) => v + 1)}>다시 시도</button>
          </p>
        )}
        {!views.length ? (
          <section className="manage empty-state">
            <h1>가입이 완료됐어요</h1>
            <p>
              관리자가 이용 프로그램과 담당 코치를 지정하면 시작할 수 있어요.
            </p>
            <button onClick={() => setRefresh((v) => v + 1)}>
              등록 상태 확인
            </button>
          </section>
        ) : (
          <Suspense
            fallback={<p className="center-state">화면을 불러오는 중...</p>}
          >
            {mode === "management" && (
              <Management
                profile={profile}
                onServicesChanged={() => setRefresh((v) => v + 1)}
              />
            )}
            {mode === "ntac" && <App profile={profile} />}
            {mode === "reviewer" && <ReviewerMember profile={profile} enrollment={reviewerEnrollment} />}
            {mode === "pt" && <PTMember profile={profile} embedded />}
            {mode === "group" && <GroupMember profile={profile} />}
          </Suspense>
        )}
        <PrivacyLinks />
      </div>
    );
  }
  if (view === "login")
    return (
      <>
        <AuthGate loginOnly />
        <div className="login-footer">
          <button onClick={() => setView("welcome")}>처음으로</button>
          <button
            onClick={() => {
              setError("");
              setView("signup");
            }}
          >
            회원 가입
          </button>
        </div>
        <PrivacyLinks />
      </>
    );
  return (
    <main className="manage auth-page">
      <section className="auth-card">
        <span className="brand-word">
          <NTACLogo />
        </span>
        {view === "welcome" ? (
          <>
            <p className="eyebrow">YOUR TRAINING, IN ONE PLACE</p>
            <h1>
              꾸준함을
              <br />
              함께 기록해요.
            </h1>
            <p>
              수업, 훈련 기록, 코치 피드백을
              <br />
              한곳에서 확인하세요.
            </p>
            <button className="primary full" onClick={() => setView("login")}>
              로그인
            </button>
            <button className="full" onClick={() => setView("signup")}>
              회원 가입
            </button>
          </>
        ) : (
          <>
            <button className="text-action" onClick={() => setView("welcome")}>
              돌아가기
            </button>
            <h1>회원 가입</h1>
            <p>기존 계정이 있다면 그대로 로그인해 주세요.</p>
            <form onSubmit={signup}>
              <fieldset disabled={busy}>
                <label>
                  이름
                  <input
                    name="name"
                    autoComplete="name"
                    minLength="2"
                    maxLength="80"
                    required
                  />
                </label>
                <label>
                  이메일
                  <input
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                  />
                </label>
                <label>
                  연락처
                  <input name="phone" type="tel" autoComplete="tel" required />
                </label>
                <label>
                  비밀번호
                  <input
                    name="password"
                    type="password"
                    autoComplete="new-password"
                    minLength="8"
                    required
                  />
                </label>
                <label>
                  비밀번호 확인
                  <input
                    name="confirm"
                    type="password"
                    autoComplete="new-password"
                    minLength="8"
                    required
                  />
                </label>
                <label className="check-line">
                  <input type="checkbox" required />
                  회원 식별 및 훈련 관리에 필요한 개인정보 수집·이용에
                  동의합니다.
                </label>
                <p className="muted">
                  <a href={`${import.meta.env.BASE_URL}privacy.html#collection`} target="_blank" rel="noopener noreferrer">
                    수집 항목·목적·보유기간 확인 (새 창)
                  </a>
                </p>
                <button className="primary full">
                  {busy ? "가입 중..." : "계정 만들기"}
                </button>
              </fieldset>
            </form>
            {notice && <p role="status">{notice}</p>}
          </>
        )}
        {error && (
          <p className="error-banner" role="alert">
            {error}
          </p>
        )}
        <PrivacyLinks />
      </section>
    </main>
  );
}
