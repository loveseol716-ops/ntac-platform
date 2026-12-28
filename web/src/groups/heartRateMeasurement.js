export function readHeartRate(value) {
  if (!value || value.byteLength < 2) return null;
  const flags = value.getUint8(0);
  if ((flags & 0x06) === 0x04) return null;
  const wide = (flags & 1) !== 0;
  if (wide && value.byteLength < 3) return null;
  const bpm = wide ? value.getUint16(1, true) : value.getUint8(1);
  return bpm > 0 ? bpm : null;
}
