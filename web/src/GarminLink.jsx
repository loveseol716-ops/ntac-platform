import {useState, useEffect, useRef} from 'react'
import {supabase} from './lib/supabase.js'

const errors = {
  failed: '연결을 완료하지 못했어요. 다시 시도해 주세요.',
  cancel: '가민 연결을 취소했습니다.',
  linked: '다른 NTAC 회원에게 연결된 가민 계정입니다. 기존 연결을 먼저 해제해 주세요.',
  expired: '연결 요청이 만료됐거나 로그인한 회원이 다릅니다. 다시 연결해 주세요.',
  permission: '가민에서 활동 공유를 허용해야 러닝을 가져올 수 있습니다.',
}

export default function GarminLink({consent}) {
  const [state,setState] = useState(null)
  const [busy,setBusy] = useState(false)
  const [notice,setNotice] = useState('')
  const pending = useRef(false)

  async function request(op='status', id=null) {
    if(pending.current) return
    pending.current = true
    setBusy(true)
    setNotice('')
    try {
      const {data,error} = await supabase.rpc('ntac_my_garmin',{op,pending:id})
      if(error || !data) throw Error()
      if(op==='start') {
        if(!data.ticket) throw Error()
        window.location.assign(import.meta.env.VITE_SUPABASE_URL+'/functions/v1/ntac-garmin-callback?start='+encodeURIComponent(data.ticket))
        return
      }
      if(data.error) {
        setNotice(errors[data.error] || errors.failed)
        const status = await supabase.rpc('ntac_my_garmin',{op:'status'})
        if(status.data) setState(status.data)
      } else {
        setState(data)
        if(op==='confirm' && data.connected) setNotice('가민 연결 완료')
        if(op==='disconnect') setNotice('NTAC 연결을 해제했습니다. 가민 앱에서도 연결된 앱을 확인해 주세요.')
        if(errors[id]) setNotice(errors[id])
      }
      if(id) {
        const url=new URL(window.location.href)
        url.searchParams.delete('garmin')
        history.replaceState(history.state,'',url)
      }
    } catch {
      setNotice('가민 연결 상태를 확인하지 못했습니다. 페이지를 새로고침해 주세요.')
    } finally {
      pending.current=false
      setBusy(false)
    }
  }

  useEffect(()=>{
    if(!consent) return
    const result = new URLSearchParams(window.location.search).get('garmin')
    request(/^[a-f0-9-]{36}$/.test(result||'')?'confirm':'status',result)
    const resume = e=>{if(e.persisted) request()}
    window.addEventListener('pageshow',resume)
    return ()=>window.removeEventListener('pageshow',resume)
  },[consent])

  const connected=state?.connected
  const last=state?.latest
  const status=connected?(state.self?'연결됨':'테스트 연결'):'미연결'
  return <section aria-label="Garmin Connect">
    <div className="nrRow"><h3>Garmin Connect</h3><strong>{!consent?'동의 필요':!state?'확인 중':status}</strong></div>
    {!consent?<p>아래에서 러닝 기록 처리에 동의하고 저장하면 가민을 연결할 수 있어요.</p>:<>
      <p>{connected&&state.self?'연결 후 워치에서 저장하고 동기화한 러닝의 거리와 시간을 가져옵니다.':'워치가 등록된 Garmin Connect 계정으로 로그인하고 활동 공유를 허용해 주세요.'}</p>
      {connected && (last?<p>최근 수신 · {new Date(last.time).toLocaleString('ko-KR',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Seoul'})}<br/>{(last.meters/1000).toFixed(2)} km · {Math.floor(last.seconds/60)}분 {last.seconds%60}초 · {last.visible?'통계 반영':'수신됨 · 통계 미반영'}</p>:<p>아직 수신한 러닝이 없습니다. 연결 전 기록은 자동으로 가져오지 못할 수 있어요.</p>)}
      {notice&&<p role="status">{notice}</p>}
      {state&&<button type="button" className="nrPrimary" disabled={busy} onClick={()=>{
        if(!connected||window.confirm('다른 가민 계정으로 교체하면 이전 가민에서 가져온 기록이 NTAC에서 삭제됩니다. 새 인증이 성공해야 교체됩니다. 계속할까요?')) request('start')
      }}>{!connected?'가민 연동하기':state.self?'가민 다시 연결':'내 가민 계정 연결'}</button>}
      {connected&&<div className="nrRow">
        <button type="button" disabled={busy} onClick={()=>request()}>수신 내역 새로고침</button>
        <button type="button" disabled={busy} onClick={()=>{if(window.confirm('NTAC의 가민 연결과 가져온 기록을 삭제할까요? 가민 원본은 유지됩니다.'))request('disconnect')}}>연결 해제</button>
      </div>}
    </>}
  </section>
}
