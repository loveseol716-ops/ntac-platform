import Withdrawal from "./Withdrawal.jsx";
import Benchmarks from "./groups/Benchmarks.jsx";
import { LevelSettings } from "./groups/Season01.jsx";
import { AdminSweatThresholdSettings } from "./groups/SweatPace.jsx";
import HeartRateSettings from "./groups/HeartRateSettings.jsx";
import { useEffect, useRef, useState } from "react";
import { supabase } from "./lib/supabase.js";
import { checked } from "./pt/api.js";
import { GROUP_TV_ENABLED } from "./groups/features.js";
export default function ProfileDialog({
  targetId,
  isAdmin = false,
  showGroupSettings = false,
  onClose,
  onSaved,
}) {
  const [tab,selectTab]=useState("records");
  const personal=!isAdmin&&showGroupSettings;
  const records=personal&&tab==="records";
  const ref = useRef(null),
    lock = useRef(false);
  const [profile, setProfile] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [password, setPassword] = useState(""),
    [confirm, setConfirm] = useState(""),
    [tvSettings, setTvSettings] = useState(null),
    [tvError, setTvError] = useState(""),
    [tvVersion, setTvVersion] = useState(0);
  useEffect(() => {
    ref.current?.showModal();
    let live = true;
    checked(
      supabase
        .from("profiles")
        .select(
          "id,full_name,email,phone,sex,birth_date,training_goal,training_experience,role",
        )
        .eq("id", targetId)
        .single(),
    )
      .then((p) => live && setProfile(p))
      .catch((e) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [targetId]);
  useEffect(() => {
    if (!GROUP_TV_ENABLED || isAdmin || !showGroupSettings) return;
    let live = true;
    setTvSettings(null);
    setTvError("");
    checked(supabase.rpc("group_bootstrap"))
      .then((ctx) => {
        if (!live) return;
        // Members edit their own TV nickname.
        if (ctx.member?.user_id !== targetId) {
          setTvError("그룹 참가 정보를 확인해 주세요.");
          return;
        }
        setTvSettings({ nickname: ctx.member.nickname || "", visible: !!ctx.member.show_on_tv });
      })
      .catch(() => live && setTvError("TV 표시 설정을 불러오지 못했어요."));
    return () => { live = false; };
  }, [targetId, isAdmin, showGroupSettings, tvVersion]);
  async function act(fn, msg) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await fn();
      setMessage(msg);
      return true;
    } catch (e) {
      setError(e.message || "변경하지 못했어요.");
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const close = () => {
    if (!busy) onClose();
  };
  return (
    <dialog
      ref={ref}
      className="manage member-dialog profile-dialog"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="section-heading">
        <h2>{isAdmin ? "회원 프로필" : "내 프로필"}</h2>
        <button onClick={close} disabled={busy}>
          닫기
        </button>
      </div>
      {error && (
        <p role="alert" className="error-banner">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="success-banner">
          {message}
        </p>
      )}
      {!profile ? (
        <p>프로필을 불러오는 중…</p>
      ) : (
        <>
          {personal&&<div className="bm-tabs" role="group" aria-label="프로필 메뉴">
            <button type="button" aria-pressed={records} onClick={()=>selectTab("records")}>운동 기록</button>
            <button type="button" aria-pressed={!records} onClick={()=>selectTab("settings")}>프로필 설정</button>
          </div>}
          {records&&<Benchmarks key={targetId}/>}
          <div className="bm-settings" hidden={records}>
          {!isAdmin && showGroupSettings && <div className="groups nt-personal"><LevelSettings key={targetId}/></div>}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                await act(
                  () =>
                    checked(
                      supabase.rpc("ntac_save_profile", {
                        target_id: targetId,
                        payload: profile,
                      }),
                    ),
                  "프로필을 저장했어요.",
                )
              )
                onSaved?.();
            }}
          >
            <fieldset disabled={busy}>
              <label>
                이름
                <input
                  required
                  minLength={2}
                  maxLength={80}
                  autoComplete="name"
                  value={profile.full_name || ""}
                  onChange={(e) =>
                    setProfile({ ...profile, full_name: e.target.value })
                  }
                />
              </label>
              <label>
                로그인 이메일
                <input readOnly value={profile.email || ""} />
              </label>
              <label>
                연락처
                <input
                  type="tel"
                  autoComplete="tel"
                  value={profile.phone || ""}
                  onChange={(e) =>
                    setProfile({ ...profile, phone: e.target.value })
                  }
                />
              </label>
              <div className="profile-two">
                <label>
                  생년월일
                  <input
                    type="date"
                    value={profile.birth_date || ""}
                    onChange={(e) =>
                      setProfile({ ...profile, birth_date: e.target.value })
                    }
                  />
                </label>
                <label>
                  성별
                  <select
                    value={profile.sex || ""}
                    onChange={(e) =>
                      setProfile({ ...profile, sex: e.target.value })
                    }
                  >
                    <option value="">선택 안 함</option>
                    <option value="male">남성</option>
                    <option value="female">여성</option>
                  </select>
                </label>
              </div>
              <label>
                운동 목표
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={profile.training_goal || ""}
                  onChange={(e) =>
                    setProfile({ ...profile, training_goal: e.target.value })
                  }
                />
              </label>
              <label>
                운동 경험
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={profile.training_experience || ""}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      training_experience: e.target.value,
                    })
                  }
                />
              </label>
              <button className="primary full">
                {busy ? "저장 중…" : "프로필 저장"}
              </button>
            </fieldset>
          </form>
          {GROUP_TV_ENABLED && !isAdmin && showGroupSettings && (
            <details className="profile-settings">
              <summary>수업 TV 공개 · 별명</summary>
              <p className="muted">수업에 참여하면 별명(없으면 등록 이름), 운동 레벨, 추천 중량과 페이스가 수업 TV에 표시돼요. 신규 회원은 기본 공개이며 심박수 공유는 별도예요.</p>
              {tvError ? <div role="alert"><p>{tvError}</p><button type="button" onClick={() => setTvVersion((v) => v + 1)}>다시 불러오기</button></div> : !tvSettings ? <p role="status">설정을 불러오는 중…</p> : (
                <form onSubmit={async (e) => {
                  e.preventDefault();
                  await act(
                    () => checked(supabase.rpc("group_set_privacy", { display_name: tvSettings.nickname.trim(), visible: tvSettings.visible })),
                    "TV 표시 설정을 저장했어요.",
                  );
                }}>
                  <fieldset disabled={busy}>
                    <label style={{display:"flex",alignItems:"center",gap:10,minHeight:48}}>
                      <input type="checkbox" checked={tvSettings.visible} style={{width:22,height:22,minHeight:22,margin:0}}
                        onChange={e=>setTvSettings({...tvSettings,visible:e.target.checked})}/>
                      수업 TV에 내 운동 정보 공개
                    </label>
                    <label>TV에 표시할 별명 (선택)<input maxLength={30} value={tvSettings.nickname} onChange={(e) => setTvSettings({ ...tvSettings, nickname: e.target.value })} placeholder="운동할 때 불릴 이름" /></label>
                    <button className="primary full">TV 설정 저장</button>
                  </fieldset>
                </form>
              )}
            </details>
          )}
          {GROUP_TV_ENABLED && !isAdmin && showGroupSettings && <HeartRateSettings key={targetId} />}
          {isAdmin && <AdminSweatThresholdSettings key={targetId} memberId={targetId} />}
          {(!isAdmin || profile.role === "member") && (
            <details className="password-settings">
              <summary>비밀번호 변경</summary>
              <p className="muted">
                {isAdmin
                  ? "회원이 사용할 새 비밀번호를 설정합니다. 기존 비밀번호는 표시되지 않아요."
                  : "새 비밀번호를 12자 이상 입력해 주세요."}
              </p>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (password !== confirm) {
                    setError("비밀번호가 일치하지 않습니다.");
                    return;
                  }
                  if (
                    await act(async () => {
                      if (isAdmin) {
                        const { data, error } = await supabase.functions.invoke(
                          "ntac-admin-password",
                          { body: { target_id: targetId, password } },
                        );
                        if (error) {
                          let detail;
                          try {
                            detail = await error.context?.json();
                          } catch {}
                          throw Error(
                            detail?.error ||
                              "비밀번호 변경 요청을 완료하지 못했어요. 잠시 후 다시 시도해 주세요.",
                          );
                        }
                        if (!data?.success)
                          throw Error(data?.error || "변경하지 못했어요.");
                      } else
                        await checked(supabase.auth.updateUser({ password }));
                    }, "비밀번호를 변경했어요.")
                  ) {
                    setPassword("");
                    setConfirm("");
                  }
                }}
              >
                <fieldset disabled={busy}>
                  <label>
                    새 비밀번호
                    <input
                      type="password"
                      autoComplete="new-password"
                      required
                      minLength={12}
                      maxLength={128}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </label>
                  <label>
                    새 비밀번호 확인
                    <input
                      type="password"
                      autoComplete="new-password"
                      required
                      minLength={12}
                      maxLength={128}
                      value={confirm}
                      onChange={(e) => setConfirm(e.target.value)}
                    />
                  </label>
                  <button className="primary full">비밀번호 변경하기</button>
                </fieldset>
              </form>
            </details>
          )}
          {!isAdmin && profile.role === "member" && (
            <Withdrawal key={targetId} email={profile.email} client={supabase} />
          )}
          </div>
        </>
      )}
    </dialog>
  );
}
