// Server-only. Caller verifies the webhook, loads the current member grant
// from trusted storage and checks consent again before persisting any summary.
export async function fetchZeppFit(callbackURL, grant, request = fetch) {
  if (grant?.active !== true || grant.fitRead !== true || grant.importConsent !== true ||
      typeof grant.accessToken !== 'string' || !grant.accessToken.trim()) throw Error('No FIT grant');
  let url;
  try { url = new URL(callbackURL); } catch { throw Error('Invalid FIT link'); }
  if (typeof callbackURL !== 'string' || url.origin !== 'https://api-open.zepp.com' ||
      url.username || url.password || url.hash || url.pathname !== '/api/activity/file' ||
      !['id','token'].every(k => url.searchParams.getAll(k).length === 1 && url.searchParams.get(k)))
    throw Error('Invalid FIT link');
  const maxBytes = 16 * 1024 * 1024;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await request(callbackURL, {method:'GET', redirect:'error', signal:controller.signal,
      headers:{Authorization:'Bearer '+grant.accessToken, Accept:'application/octet-stream'}});
    if (response.status !== 200 || response.headers.get('content-type')?.split(';')[0].trim() !== 'application/octet-stream' ||
        Number(response.headers.get('content-length')) > maxBytes) throw Error();
    const chunks = [];
    let size = 0;
    for await (const chunk of response.body) {
      size += chunk.length;
      if (size > maxBytes) throw Error();
      chunks.push(chunk);
    }
    const file = Buffer.concat(chunks, size);
    // Header precheck only. The downstream FIT decoder must verify CRC and activity type.
    if (size < 14 || ![12,14].includes(file[0]) || file.toString('latin1',8,12) !== '.FIT' ||
        file.readUInt32LE(4) + file[0] + 2 !== size) throw Error();
    return file;
  } catch {
    throw Error('Zepp FIT download failed');
  } finally {
    controller.abort();
    clearTimeout(timer);
  }
}
