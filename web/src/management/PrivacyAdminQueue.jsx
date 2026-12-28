import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase.js';
export default function PrivacyAdminQueue({ onDelete, version }) {
 const [queue,setQueue]=useState(null),[error,setError]=useState('');
 useEffect(()=>{let live=true;supabase.rpc('ntac_privacy_admin_queue').then(({data,error})=>{if(live){setQueue(data);setError(error?'탈퇴 요청 목록을 불러오지 못했어요.':'');}});return()=>{live=false;};},[version]);
 const rows=[...(queue?.requests||[]),...(queue?.retries||[])];
 if(error)return <p role="alert">{error}</p>;
 if(!rows.length)return null;
 return <section className="surface"><h2>탈퇴·삭제 처리 대기 {rows.length}건</h2><p>본인 확인·환불 및 법정 보존자료를 검토하고 삭제 후 가입 이메일로 결과를 안내해 주세요. 삭제에 실패한 요청은 목록에 남습니다.</p>{rows.map(p=><div className="button-row" key={p.id}><span>{p.full_name} · {p.email}</span><button onClick={()=>onDelete(p)}>확인 후 삭제 처리</button></div>)}</section>;
}
