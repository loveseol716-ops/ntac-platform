// Verify the JWT using Auth, then authorize via the caller's database/RLS context.
// Profile, training and NTAC-only Auth deletion are one database transaction.
import { corsHeaders } from '../_shared/cors.js';

export function deleteMemberHandler(createClient, env) {
  return async (req) => {
    const headers = corsHeaders(req, env);
    const reply = (status, body) => new Response(JSON.stringify(body), { status, headers });
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (req.method !== "POST") return reply(405, { error: "지원하지 않는 요청이에요." });
    try {
      const token = req.headers.get("Authorization")?.match(/^Bearer (.+)$/i)?.[1];
      if (!token) return reply(401, { error: "다시 로그인해 주세요." });
      const caller = createClient(env("SUPABASE_URL"), env("SUPABASE_ANON_KEY"), {
        auth: { persistSession: false, autoRefreshToken: false },
        global: { headers: { Authorization: `Bearer ${token}` } },
      });
      const { data: auth, error: authError } = await caller.auth.getUser(token);
      if (authError || !auth?.user) return reply(401, { error: "다시 로그인해 주세요." });
      const { data: actor, error: actorError } = await caller.from("profiles").select("role,deleted_at").eq("id", auth.user.id).single();
      if (actorError || actor?.deleted_at || !["owner", "admin"].includes(actor?.role)) return reply(403, { error: "관리자 권한이 필요해요." });
      const body = await req.json();
      if (!body || body.review_confirmed !== true || typeof body.target_id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.target_id) ||
        typeof body.confirm_email !== "string" || !body.confirm_email.trim() || body.confirm_email.length > 320) return reply(400, { error: "삭제할 회원과 이메일을 확인해 주세요." });
      if (body.target_id === auth.user.id) return reply(403, { error: "본인 계정은 삭제할 수 없어요." });
      // The database locks the target Auth row, preserves other applications,
      // and atomically deletes NTAC records and NTAC-only login credentials.
      const { data: erased, error: disableError } = await caller.rpc("ntac_erase_member_data", { target_id: body.target_id, confirm_email: body.confirm_email.trim(), review_confirmed: true });
      if (disableError) return reply(400, { error: "삭제 준비를 완료하지 못했어요. 이메일·코치 배정·보존자료 검토를 확인해 주세요." });
      if (!erased?.data_erased || typeof erased.shared_auth !== "boolean") return reply(502, { error: "삭제 결과를 확인하지 못했어요. 관리자 대기 목록을 확인해 주세요." });
      return reply(200, { success: true, data_erased: true, shared_account_retained: erased.shared_auth });
    } catch {
      return reply(400, { error: "요청을 처리하지 못했어요. 입력 내용을 확인하고 다시 시도해 주세요." });
    }
  };
}
