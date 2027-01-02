import { useRef, useState } from "react";

export default function Withdrawal({ email, client }) {
  const [state, set] = useState("idle");
  const [confirmed, confirm] = useState(false);
  const [address, enter] = useState("");
  const lock = useRef(false);
  const matches = !!email && address.trim().toLowerCase() === email.trim().toLowerCase();

  async function check() {
    if (lock.current || state === "sent") return;
    lock.current = true;
    set("loading");
    try {
      const { data, error } = await client.rpc("ntac_privacy_status");
      if (error || !data) throw Error();
      set(data.withdrawal_requested ? "sent" : data.enabled && !data.staff && email ? "ready" : "offline");
    } catch {
      set("error");
    } finally { lock.current = false; }
  }

  async function request(event) {
    event.preventDefault();
    if (lock.current || state !== "ready" || !matches || !confirmed) return;
    lock.current = true;
    set("sending");
    try {
      const { data, error } = await client.rpc("ntac_privacy_status");
      if (error || !data) throw Error();
      if (!data.withdrawal_requested) {
        if (!data.enabled || data.staff) { set("offline"); return; }
        const result = await client.rpc("ntac_request_withdrawal", { confirm_email: address.trim() });
        if (result.error) throw Error();
      }
      set("sent");
    } catch {
      set("error");
    } finally {
      lock.current = false;
      enter("");
      confirm(false);
    }
  }

  return <details className="password-settings" onToggle={e => {
    if (e.currentTarget.open) check();
    else { enter(""); confirm(false); }
  }}>
    <summary>회원 탈퇴 및 계정 삭제</summary>
    <p>계정과 프로필, 운동·건강 기록의 삭제를 요청합니다. 법령상 보관 의무가 있는 자료는 제외됩니다. 별도 대회의 공통 로그인 계정은 유지됩니다.</p>
    {state === "sent" ? <p role="status">삭제 요청이 접수됐습니다. 운영자가 확인 후 처리합니다. 아직 삭제가 완료된 상태는 아닙니다.</p>
    : state === "offline" ? <p>현재 앱 내 접수를 이용할 수 없습니다. 아래 안내에서 이메일로 요청할 수 있습니다.</p>
    : state === "error" ? <div role="alert">접수 상태를 확인하지 못했습니다. <button type="button" onClick={check}>다시 확인</button></div>
    : state === "ready" ? <form onSubmit={request}>
      <p>접수 즉시 건강정보 동의를 철회하고 수업 TV 공개를 중지하며 심박 연동 설정을 삭제합니다. 처리 후 기록은 복구할 수 없습니다.</p>
      <label>가입 이메일<input type="email" required autoComplete="off" value={address} onChange={e=>enter(e.target.value)} /></label>
      {address && !matches && <p>가입 이메일과 일치하지 않습니다.</p>}
      <label className="check-line"><input type="checkbox" required checked={confirmed} onChange={e=>confirm(e.target.checked)} />위 내용을 확인했고 계정과 관련 정보 삭제를 요청합니다.</label>
      <button type="submit" disabled={!confirmed || !matches}>계정 삭제 요청</button>
    </form> : <p role="status">{state === "sending" ? "접수 중…" : "접수 상태 확인 중…"}</p>}
    <a style={{color:"inherit"}} href={import.meta.env.BASE_URL+"delete-account.html"} target="_blank" rel="noopener noreferrer">삭제 범위 및 이메일 요청 안내</a>
  </details>;
}
