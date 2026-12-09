export function readHeartRate(measurement) {
  if (!measurement || measurement.byteLength < 2) return null;
  const wide = (measurement.getUint8(0) & 1) !== 0;
  if (wide && measurement.byteLength < 3) return null;
  const bpm = wide ? measurement.getUint16(1, true) : measurement.getUint8(1);
  return bpm > 0 ? bpm : null;
}

export function heartRateColor(bpm) {
  if (bpm < 100) return "#304454";
  if (bpm < 130) return "#113327";
  if (bpm < 150) return "#3e4a1d";
  if (bpm < 170) return "#694014";
  return "#671f36";
}
