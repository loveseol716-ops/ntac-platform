// Server-only. Caller verifies the webhook, loads the current member grant
// from trusted storage and checks consent again before persisting any summary.
export async function fetchZeppFit(callbackURL, grant, request = fetch) {
  if (grant?.active !== true || grant.fitRead !== true || grant.importConsent !== true ||
      typeof grant.accessToken !== 'string' || !grant.accessToken.trim()) throw Error('No FIT grant');
  validateLink(callbackURL);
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

function validateLink(callbackURL) {
  let url;
  try { url = new URL(callbackURL); } catch { throw Error('Invalid FIT link'); }
  if (typeof callbackURL !== 'string' || url.origin !== 'https://api-open.zepp.com' ||
      url.username || url.password || url.hash || url.pathname !== '/api/activity/file' ||
      !['id','token'].every(k => url.searchParams.getAll(k).length === 1 && url.searchParams.get(k)))
    throw Error('Invalid FIT link');
  return url;
}

// Parse only. No network or database work during notification handling.
// Use a durable unique key across deliveries. Never log the one-time URL.
// Check the linked account, consent and decoded FIT activity before import.
export function parseZeppRuns(body) {
  try {
    if (typeof body !== 'string' || Buffer.byteLength(body) > 1048576) throw Error();
    const messages = JSON.parse(body);
    if (!Array.isArray(messages)) throw Error();
    const jobs = new Map();
    for (const message of messages) {
      if (typeof message !== 'string') throw Error();
      const {activityFiles} = JSON.parse(message);
      if (!Array.isArray(activityFiles)) throw Error();
      for (const {userId,summaryId,fileType,activityType,callbackURL} of activityFiles) {
        if (!['OUTDOOR_RUN','TRAILRUN','TREADMILL'].includes(activityType)) continue;
        if (fileType !== 'FIT' || typeof userId !== 'string' || !userId.trim() || userId.length > 160 ||
            typeof summaryId !== 'string' || !/^\d{1,32}-file$/.test(summaryId)) throw Error();
        const url = validateLink(callbackURL);
        if (url.searchParams.get('id')+'-file' !== summaryId) throw Error();
        const key = JSON.stringify(['zepp',userId,summaryId]);
        jobs.set(key,{key,userId,summaryId,activityType,callbackURL});
      }
    }
    return [...jobs.values()];
  } catch { throw Error('Invalid Zepp notification'); }
}
