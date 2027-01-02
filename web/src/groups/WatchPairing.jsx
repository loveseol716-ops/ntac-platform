import { useEffect, useState } from "react";
import { rpc } from "./api.js";

export function MyWatch() {
  const [status,setStatus]=useState("");
  const [code,setCode]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  useEffect(()=>{
    let current=true;
    rpc("ntac_my_watch",{op:"status"}).then(s=>{if(current)setStatus(s);})
      .catch(e=>{if(current)setError(e.message);});
    return ()=>{current=false;};
  },[]);
  useEffect(()=>{
    if(!code)return;
    let current=true;
    const poll=setInterval(async()=>{
      try {
        const s=await rpc("ntac_my_watch",{op:"status"});
        if(current&&s!=="pending"){setStatus(s);setCode("");}
      }catch{ /* network recovery on next tick */ }
    },5000);
    const expire=setTimeout(()=>{setCode("");setStatus("off");},600000);
    return ()=>{current=false;clearInterval(poll);clearTimeout(expire);};
  },[code]);
  async function change(op){
    if(status==="paired"&&!window.confirm("기존 워치 자동 연결을 해제할까요?"))return;
    setBusy(true);setError("");
    try{
      const value=await rpc("ntac_my_watch",{op});
      setCode(op==="issue"?value:"");
      setStatus(op==="issue"?"pending":"off");
    }catch(e){setError(e.message);}finally{setBusy(false);}
  }
  return <div>
    <strong>내 워치 자동 연결 · {status==="paired"?"등록 완료":status==="pending"?"등록 대기":"미등록"}</strong>
    <p className="muted">동의하면 수업 참여 중 체육관 노트북에서 워치를 인식하고 이름과 심박을 표시합니다. 워치 주소는 노트북에 저장되며 심박 기록은 저장하지 않습니다. 프로필에서 언제든 해제할 수 있습니다.</p>
    {code&&<p role="status">코치에게 보여 주세요 · 10분간 유효<br/><strong style={{fontSize:23,letterSpacing:2}}>{code}</strong></p>}
    {error&&<p role="alert">{error}</p>}
    <button type="button" disabled={busy} onClick={()=>change("issue")}>{status==="paired"?"워치 교체":status==="pending"?"코드 다시 받기":"동의하고 등록 코드 받기"}</button>
    {status&&status!=="off"&&<button type="button" disabled={busy} onClick={()=>change("remove")}>자동 연결 해제</button>}
  </div>;
}

export function StationKey({wall}) {
  const [key,setKey]=useState("");
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  async function issue(enable){
    if(!window.confirm(enable?"새 키를 발급하면 이 TV의 기존 수신기 키가 만료됩니다. 계속할까요?":"이 TV의 윈도우 수신기 연결을 중지할까요?"))return;
    setBusy(true);
    try{
      const next=await rpc("ntac_station_key",{wid:wall,enable_receiver:enable});
      setKey(next||"");setMessage(enable?"본인 노트북 수신기에만 붙여넣으세요.":"수신기 해제 완료");
    }catch(e){setMessage(e.message);}finally{setBusy(false);}
  }
  return <details className="g-panel" onToggle={e=>{if(!e.currentTarget.open){setKey("");setMessage("");}}}>
    <summary>Windows 워치 자동 연결</summary>
    <a href="https://github.com/loveseol716-ops/ntac-platform/actions/runs/53292602012/artifacts/18463473360" target="_blank" rel="noreferrer" style={{color:"#bcebcf"}}>Windows 수신기 다운로드 · GitHub 로그인</a>
    <p>전용 수신기에서 처음 한 번 키를 저장하고 Windows 로그인 시 자동 실행을 켜세요. 회원은 내 프로필 → 수업 TV 심박 설정에서 등록 코드를 받습니다.</p>
    <p>TV 심박 표시가 켜진 수업 중 참여한 회원만 수신합니다. 노트북에만 표시되며 TV 링크에는 전송되지 않습니다. 브라우저 테스트와 동시에 연결하지 마세요.</p>
    <div className="g-actions">
      <button type="button" disabled={busy} onClick={()=>issue(true)}>수신기 키 발급</button>
      <button type="button" disabled={busy} onClick={()=>issue(false)}>수신기 해제</button>
    </div>
    {key&&<button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(key);setMessage("복사 완료");}catch{setMessage("클립보드 권한을 확인하세요.");}}}>키 복사</button>}
    <p role="status">{message}</p>
  </details>;
}
