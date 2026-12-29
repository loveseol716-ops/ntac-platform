// Provider-neutral, pure preparation only. No OAuth, network calls, or persistence.
const providers = new Set(["apple_health", "garmin", "zepp"]);
const kinds = new Set(["outdoor_run", "treadmill_run", "unknown_run"]);
const validId = v => typeof v === "string" && v.length > 0 && v.length <= 160 && !/[\u0000-\u001f]/.test(v);
function metric(value, max, label, required = false) {
  if (value == null && !required) return null;
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0 || value > max) throw new TypeError("invalid " + label);
  return value;
}
// Called only with validated provider-adapter output, never with a raw webhook or member ID from a client.
// Account/member association and consent must be checked by the authenticated server before calling.
export function normalizeRunningSummary(value) {
  if (!value || !providers.has(value.provider) || !kinds.has(value.kind)) throw new TypeError("unsupported provider or activity");
  if (!validId(value.providerActivityId)) throw new TypeError("invalid activity ID");
  if (typeof value.startedAt !== "string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?(?:Z|[+-]\d\d:\d\d)$/.test(value.startedAt)) throw new TypeError("explicit timestamp timezone required");
  const millis = Date.parse(value.startedAt);
  if (!Number.isFinite(millis)) throw new TypeError("invalid time");
  const durationSeconds = metric(value.durationSeconds, 86_400, "duration", true);
  const distanceMeters = metric(value.distanceMeters, 500_000, "distance");
  const meanHeartRate = metric(value.meanHeartRate, 300, "heart rate");
  return Object.freeze({ provider: value.provider, providerActivityId: value.providerActivityId,
    kind: value.kind, startedAt: new Date(millis).toISOString(), durationSeconds, distanceMeters, meanHeartRate,
    paceSecondsPerKm: distanceMeters === null ? null : durationSeconds / (distanceMeters / 1000) });
}
// Account ID must be obtained by server-side verified authorization; key is scoped to the member.
export function importKey(memberId, providerAccountId, summary) {
  if (!validId(memberId) || !validId(providerAccountId) || !providers.has(summary.provider) || !validId(summary.providerActivityId)) throw new TypeError("invalid identity");
  return JSON.stringify([memberId, summary.provider, providerAccountId, summary.providerActivityId]);
}
// Flag possible cross-provider duplicates for review only; never silently delete or combine records.
export function possibleCrossProviderDuplicate(a, b) {
  return a.provider !== b.provider &&
    Math.abs(Date.parse(a.startedAt) - Date.parse(b.startedAt)) <= 120_000 &&
    Math.abs(a.durationSeconds - b.durationSeconds) <= 120 &&
    a.distanceMeters !== null && b.distanceMeters !== null &&
    Math.abs(a.distanceMeters-b.distanceMeters) <= Math.max(100, Math.max(a.distanceMeters,b.distanceMeters)*0.03);
}
