import { useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase.js";

export default function DeleteMemberDialog({ member, onClose, onDeleted }) {
  const ref = useRef(null), lock = useRef(false);
  const [confirmation, setConfirmation] = useState(""), [reviewed, setReviewed] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState("");
  useEffect(() => { ref.current?.showModal(); }, []);
  const close = () => { if (!lock.current) onClose(); };
  return <dialog ref={ref} className="manage member-dialog" onCancel={(e) => { e.preventDefault(); close(); }}>
    <div className="section-heading"><h2>회원 계정 삭제</h2><button disabled={busy} onClick={close}>닫기</button></div>
    <p><strong>{member.full_name || "이름 미입력 회원"}</strong><br /><span className="account-delete-email">{member.email}</span></p>
    <p>회원 프로필·건강정보·러닝·수업 기록·PT 이력을 실제 삭제하며 복구할 수 없어요. 별도 대회 서비스 이용 계정과 그 대회 기록은 유지될 수 있어요.</p>
    <form onSubmit={async (e) => {
      e.preventDefault();
      if (lock.current || !reviewed || confirmation.trim().toLowerCase() !== member.email?.trim().toLowerCase()) return;
      lock.current = true; setBusy(true); setError("");
      try {
        const { data, error } = await supabase.functions.invoke("ntac-admin-delete-member-v2", { body: { target_id: member.id, confirm_email: confirmation.trim(), review_confirmed: reviewed } });
        if (error) {
          let detail; try { detail = await error.context?.json(); } catch {}
          throw Error(detail?.error || "계정 삭제에 실패했어요. 다시 시도해 주세요.");
        }
        if (!data?.success) throw Error(data?.error || "삭제하지 못했어요.");
        onDeleted();
      } catch (error) { setError(error.message); }
      finally { lock.current = false; setBusy(false); }
    }}><fieldset disabled={busy}>
      <label>확인을 위해 위 회원의 이메일을 입력해 주세요<input type="email" required autoComplete="off" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} /></label>
      <label><input type="checkbox" required checked={reviewed} onChange={e => setReviewed(e.target.checked)} />회원의 삭제 의사와 본인을 확인했고, 환불·법정 보존 대상 거래자료와 별도 사본을 검토했습니다. 보존이 필요한 자료는 근거·기간에 따라 별도 관리하고 운동·건강정보는 삭제합니다.</label>
      {error && <p className="error-banner" role="alert">{error}</p>}
      <div className="button-row"><button type="button" onClick={close}>취소</button><button className="account-delete-button" disabled={!reviewed || confirmation.trim().toLowerCase() !== member.email?.trim().toLowerCase()}>{busy ? "삭제 중…" : "계정 삭제"}</button></div>
    </fieldset></form>
  </dialog>;
}
