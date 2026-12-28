const currentOrigins = 'https://loveseol716-ops.github.io,https://ntac-noltogym.netlify.app';

// An explicit server-side list, not an arbitrary reflected request origin.
// Configure NTAC_ALLOWED_ORIGINS with exact HTTPS origins before cutover.
export function corsHeaders(req, env) {
  const configured = env('NTAC_ALLOWED_ORIGINS');
  const allowed = (configured === undefined ? currentOrigins : configured)
    .split(',').map(value => value.trim()).filter(value => {
      try {
        const url = new URL(value);
        return url.protocol === 'https:' && url.origin === value;
      } catch { return false; }
    });
  const origin = req.headers.get('Origin');
  return {
    ...(allowed.includes(origin) ? { 'Access-Control-Allow-Origin': origin } : {}),
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-api-version',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
  };
}
