import { useState } from 'react';
import { supabase } from './lib/supabase.js';
import PrivacyLinks from './PrivacyLinks.jsx';
export const PRIVACY_VERSION = '2026-12-28.1';
export default function PrivacyCenter({ status, onSaved, onLogout, compact = false }) {
  const [privacy, setPrivacy] = useState(false), [health, setHealth] = useState(false);
  const [email, setEmail] = useState(''), [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [requested, setRequested] = useState(!!status?.withdrawal_requested);
  async function act(fn) { if (busy) return; setBusy(true);setError('');try { const {error}=await fn();if(error)throw error; await onSaved?.(); }catch(e){setError(e.message || '저장하지 못했어요. 다시 시도해 주세요.');}finally{setBusy(false);} }
  return <section className="manage surface privacy-center" aria-label="개인정보와 건강정보 동의">
    <h2>{requested ? '탈퇴·삭제 요청을 접수했어요' : '내 정보 이용 안내'}</h2>
    {requested ? <p>훈련 기능과 TV 심박 공유를 중단했어요. 운영자가 본인 확인과 보존 대상 검토 후 기록을 삭제하고 가입 이메일로 결과를 안내합니다. 요청 문의: <a href="mailto:budcompany.kr@gmail.com">budcompany.kr@gmail.com</a></p> : <>
      <p>NTAC의 개인별 훈련·건강기록 기능을 이용하기 전에 확인해 주세요. 버전 {PRIVACY_VERSION}</p>
      <p><strong>계정 정보:</strong> 이름·이메일·연락처·회원 식별자를 가입, 본인 확인, 서비스 안내에 사용합니다. 탈퇴 시 삭제하며 법정 보존 대상은 근거와 기간을 안내해 분리 관리합니다.</p>
      <p><strong>건강정보 별도 동의:</strong> 체성분, 컨디션·수면·통증, 운동·테스트·러닝 기록, 운동 강도와 코칭 메모를 훈련 추천·변화 확인·코칭에 사용합니다. 본인과 업무 권한이 있는 관리자·담당 코치가 확인하며 탈퇴·삭제 요청 시 삭제합니다.</p>
      <p>건강정보 동의는 선택할 수 있어요. 동의하지 않으면 개인별 훈련·기록 기능 이용은 제한되지만 계정 관리와 문의·삭제 요청은 가능합니다. 처음 동의를 저장하거나 건강정보 동의를 철회하면 기존 TV 공유가 꺼집니다. TV·외부 심박 공유는 프로필에서 별도로 선택하며 워치 자동 연동은 아직 제공하지 않습니다.</p>
      <fieldset disabled={busy}>
        <label><input type="checkbox" checked={privacy} onChange={e=>setPrivacy(e.target.checked)} />개인정보 수집·이용 안내를 확인하고 동의합니다.</label>
        <label><input type="checkbox" checked={health} onChange={e=>setHealth(e.target.checked)} />건강정보 수집·이용에 별도로 동의합니다.</label>
        <button disabled={!privacy} onClick={()=>act(()=>supabase.rpc('ntac_accept_privacy',{policy_version:PRIVACY_VERSION,health_consent:health}))}>{busy?'저장 중…':health?'동의하고 훈련 이용':'건강정보 동의 없이 계정 관리'}</button>
      </fieldset>
      {status?.accepted_at && <p>현재 건강정보 동의: {status.health_consent?'동의':'미동의'}</p>}
      {!status?.staff && <details><summary>건강정보 동의 철회·탈퇴 및 기록 삭제 요청</summary>
        <p>요청하면 훈련 이용과 TV 심박 공유가 중단됩니다. 기록 삭제는 운영자가 확인 후 처리하며 완료 후 복구할 수 없습니다. 별도 대회 서비스의 계정과 기록은 이 요청에 포함되지 않습니다. 계정 유지 상태에서 특정 정보만 삭제하려면 문의 이메일로 알려 주세요.</p>
        <form onSubmit={e=>{e.preventDefault();if(confirm)act(async()=>{const r=await supabase.rpc('ntac_request_withdrawal',{confirm_email:email.trim()});if(!r.error)setRequested(true);return r;});}}>
          <fieldset disabled={busy}><label>가입 이메일<input type="email" required autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} /></label>
          <label><input type="checkbox" required checked={confirm} onChange={e=>setConfirm(e.target.checked)} />NTAC 탈퇴와 개인정보·운동·건강 기록 삭제를 요청합니다.</label>
          <button disabled={!confirm}>{busy?'접수 중…':'탈퇴·삭제 요청'}</button></fieldset>
        </form>
      </details>}
    </>}
    {error && <p role="alert" className="error-banner">{error}</p>}
    <PrivacyLinks />
    {!compact && onLogout && <button onClick={onLogout}>로그아웃</button>}
  </section>;
}
