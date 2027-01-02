import { useEffect, useState } from "react";
import { rpc } from "./api.js";

function WatchHelp() {
  const [device,setDevice]=useState("garmin");
  return <details style={{padding:"10px 0",color:"inherit"}}>
    <summary style={{cursor:"pointer"}}>워치별 심박 전송 방법</summary>
    <div style={{display:"flex",flexWrap:"wrap",gap:6,margin:"12px 0"}}>
      {[["garmin","가민"],["amazfit","어메이즈핏"],["apple","애플워치"]].map(([id,label])=>
        <button type="button" key={id} aria-pressed={device===id} onClick={()=>setDevice(id)}
          style={{flex:"1 1 auto",minHeight:44,padding:"6px 9px",background:device===id?"#10533f":"#242e30",
            color:"#f3faf6",border:device===id?"1px solid #86d8ae":"1px solid #445356",borderRadius:10}}>
          {label}
        </button>)}
    </div>
    <div style={{lineHeight:1.65,wordBreak:"keep-all"}} aria-live="polite">
      {device==="garmin"&&<p>Forerunner 265에서 UP 길게 → 건강 및 웰니스 → 손목 심박 → 심박수 전송 → START를 누르세요.</p>}
      {device==="amazfit"&&<p>워치 앱 목록에서 Heart Rate Push(심박수 전송)를 켜세요. 운동 설정에 운동 중 심박수 전송이 있다면 켜고 운동을 시작하세요. 모델과 펌웨어에 따라 지원 여부가 달라집니다.</p>}
      {device==="apple"&&<>
        <p>아이폰과 애플워치에서 <a style={{color:"#9fe7cc"}} target="_blank" rel="noopener noreferrer" href="https://apps.apple.com/kr/app/heartcast-heart-rate-monitor/id1499771124">HeartCast</a>를 열고 건강 및 블루투스 권한을 확인하세요. 수업마다 워치에서 Start를 누르고 아이폰을 가까이 두세요.</p>
        <p>아이폰이 심박을 전송합니다. 기기 주소가 바뀌어 인식되지 않으면 코치와 함께 다시 등록하세요.</p>
      </>}
      <p>처음에는 본인 기기만 전송을 켜고 코치에게 등록 코드를 보여 주세요. 이후에는 수업에 참여하고 심박 전송을 켜면 수신기가 등록된 기기를 찾습니다.</p>
    </div>
  </details>;
}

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
    <p className="muted">동의하면 수업 참여 중 체육관 노트북에서 워치를 인식하고 이름과 심박을 표시합니다. 송출 기기 주소는 노트북에 저장되며 심박 리포트는 나의 기록 → 스웻에서 별도 동의한 경우에만 저장됩니다. 프로필에서 언제든 해제할 수 있습니다.</p>
    <WatchHelp />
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
    <a href="https://github.com/loveseol716-ops/ntac-platform/actions/runs/53293189296/artifacts/18463937415" target="_blank" rel="noreferrer" style={{color:"#bcebcf"}}>Windows 수신기 다운로드 · GitHub 로그인</a>
    <WatchHelp />
    <p>전용 수신기에서 처음 한 번 키를 저장하고 Windows 로그인 시 자동 실행을 켜세요. 워치 검색 후 회원 코드를 입력하면 심박 신호를 확인한 뒤 등록합니다. 회원은 내 프로필 → 수업 TV 심박 설정에서 등록 코드를 받습니다.</p>
    <p>TV 심박 표시가 켜진 수업 중 참여한 회원만 수신합니다. 노트북에만 표시되며 TV 링크에는 전송되지 않습니다. 브라우저 테스트와 동시에 연결하지 마세요.</p>
    <div className="g-actions">
      <button type="button" disabled={busy} onClick={()=>issue(true)}>수신기 키 발급</button>
      <button type="button" disabled={busy} onClick={()=>issue(false)}>수신기 해제</button>
    </div>
    {key&&<button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(key);setMessage("복사 완료");}catch{setMessage("클립보드 권한을 확인하세요.");}}}>키 복사</button>}
    <p role="status">{message}</p>
  </details>;
}
