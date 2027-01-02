// One timeline for both screens. Use the same coach override and server clock.
export function tvStage(plan, startsAt, now) {
  const { pin, anchor, at, type, name } = plan;
  if (pin && pin !== "auto") return pin;
  if (type === "bomb_sweat" && at[0] === 8 && name?.includes("E08")) return "ALL";
  const minutes = (now - Date.parse(anchor || startsAt)) / 60000;
  return minutes >= at[2] ? "C" : minutes >= at[1] ? "B" : minutes >= at[0] ? "A" : "WARM-UP";
}

export function tvView(plan, stage, heart, pace) {
  if (!plan) return "default";
  if (plan.type.endsWith("_strength")) {
    if (heart) return "scale";
    return stage === "B" || stage === "C" ? "work" : "default";
  }
  if (heart) return "default";
  if (stage === "ALL") return "scale";
  if (stage === "WARM-UP" || stage === "A") {
    if (plan.type === "gentle_sweat" && pace) return "default";
    return plan.description ? "work" : "scale";
  }
  return "scale";
}
