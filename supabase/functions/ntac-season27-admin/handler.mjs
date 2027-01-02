// The service RPC is internal. Only the projected training prescription leaves this handler.
import { assigned27, names, tier, withProfileTT } from './season27.mjs'

const label = l => l < 0 ? '걷기·조깅 적응' : names[l]
function setup(p, tt27) {
  if (!p) return null
  const effective = withProfileTT(p, tt27), current = tier(effective)
  const rec = tier({...effective, selected_level:null})
  return {effective:p.effective, freq:p.freq, days:p.days, mins:p.mins, longest:p.longest,
    experienced:p.experienced, rpeOnly:p.rpe_only, ttPace:effective.tt&&!p.rpe_only ? Math.round(1800000/effective.tt) : null,
    ttSource:p.tt?'입력값':effective.tt?'프로필 기준 TT':null,
    selected:p.selected_level == null ? null : label(p.selected_level), recommended:label(rec.rank),
    applied:label(current.l), cPending:current.rank===4&&!p.c_ok, submitted:p.submitted??null,
    setupMethod:p.setup_method??null,setupConfirmedAt:p.setup_confirmed_at??null,setupReviewRequired:!!p.setup_review_required}
}
function row(p) {
  return {uid:p.uid, name:p.name, role:p.role, status:p.status, shared:p.shared,
    latest:setup(p.latest,p.tt27)}
}
export function projectAdminData(raw, monday) {
  if (raw.roster) return {today:raw.today,weeks:raw.weeks,roster:raw.roster.map(row)}
  const p=raw.person
  const data={season27:raw.season27,tt27:p.tt27,weeks27:raw.rule?[raw.rule]:[],
    race27:raw.race27,entries:raw.entries,results27:raw.results27}
  const active=p.status==='approved'&&monday?data.season27?.filter(s=>s.effective<=monday).at(-1):null
  const sessions=assigned27(data,[]).map(s=>({date:s.date,title:s.title,sessionType:s.sessionType,
    duration:s.duration,target:s.target,summary:s.summary,optional:s.optional,keyPoint:s.keyPoint,
    sections:s.sections.map(({title,items})=>({title,items}))}))
  return {person:{...row(p),initial:setup(p.initial?.setup_review_original||p.initial,null),
    active:setup(active,p.tt27)},sessions,weekPublished:!!raw.rule}
}

export function seasonAdminHandler(createClient, env) {
  return async req => {
    const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type, x-retry-count, traceparent, tracestate, baggage',
      'Access-Control-Allow-Methods':'POST, OPTIONS','Content-Type':'application/json','Cache-Control':'no-store'}
    const reply=(status,data)=>new Response(JSON.stringify(data),{status,headers})
    if(req.method==='OPTIONS') return new Response(null,{status:204,headers})
    if(req.method!=='POST') return reply(405,{error:'지원하지 않는 요청입니다.'})
    try {
      const token=req.headers.get('Authorization')?.match(/^Bearer (.+)$/i)?.[1]
      if(!token)return reply(401,{error:'로그인이 필요합니다.'})
      const url=env('SUPABASE_URL')
      const caller=createClient(url,env('SUPABASE_ANON_KEY'),{auth:{persistSession:false,autoRefreshToken:false}})
      const {data:auth,error:authError}=await caller.auth.getUser(token)
      if(authError||!auth?.user)return reply(401,{error:'로그인이 필요합니다.'})
      const body=await req.json()
      const target=body?.uid??null, monday=body?.monday??null
      if(target!==null&&(typeof target!=='string'||!(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i).test(target)))return reply(400,{error:'회원 정보를 확인해 주세요.'})
      if(monday!==null&&(typeof monday!=='string'||!(/^2027-\d{2}-\d{2}$/).test(monday)||monday<'2027-01-04'||monday>'2027-05-10'))return reply(400,{error:'시즌 주차를 확인해 주세요.'})
      const admin=createClient(url,env('SUPABASE_SERVICE_ROLE_KEY'),{auth:{persistSession:false,autoRefreshToken:false}})
      const {data,error}=await admin.rpc('season27_admin_projection',{actor_id:auth.user.id,target_id:target,selected_monday:monday})
      if(error?.code==='42501')return reply(403,{error:'대표 계정에서만 확인할 수 있습니다.'})
      if(error||!data)return reply(500,{error:'참여자 정보를 불러오지 못했습니다.'})
      return reply(200,projectAdminData(data,monday))
    }catch{return reply(500,{error:'참여자 정보를 불러오지 못했습니다.'})}
  }
}
