// Season 01 roadmap: high-level training intent only. The weekly WOD remains
// private until approved in the program review desk.
export const SEASON01_ROTATIONS = [
  { number: 1, start: 1, end: 6, title: "ROTATION 01", lifts: { gentle_strength: "Deadlift", bomb_strength: "Clean & Jerk" }, tests: { gentle_strength: "Deadlift 5RM", bomb_strength: "Clean & Jerk 1RM" } },
  { number: 2, start: 7, end: 12, title: "ROTATION 02", lifts: { gentle_strength: "Bench Press", bomb_strength: "Snatch" }, tests: { gentle_strength: "Bench Press 5RM", bomb_strength: "Snatch 1RM" } },
];

// Each row: phase, weekly theme, load direction, assessment, class-specific focus.
// W4 is the planned deload. W6 tests the first lifting rotation, W11 tests
// SWEAT, and W12 tests the second lifting rotation.
const rows = [
  ["build", "기준 설정 · 기본기", "기술과 시작 강도 설정", null,
    "힌지와 브레이싱을 익히고 안정적인 시작 중량을 찾아요.",
    "클린과 저크의 연결, 프론트랙과 캐치 자세를 익혀요.",
    "개인별 기본 페이스를 찾고 일정한 출력을 유지해요.",
    "짧은 전력 구간과 충분한 회복으로 출력 기준을 확인해요."],
  ["build", "제어 · 가속", "정확한 동작과 반복 품질", null,
    "템포를 제어하며 힌지의 안정성과 근지구력을 키워요.",
    "바벨의 가속과 정확한 리프팅 타이밍을 연습해요.",
    "유산소와 복합 동작을 연결해 꾸준한 페이스를 유지해요.",
    "빠른 가속과 짧은 강한 구간을 반복해요."],
  ["build", "근력과 페이스 확장", "점진적 강도 증가", null,
    "반복 품질을 유지하면서 데드리프트 중량을 점차 높여요.",
    "빠르게 바벨 아래로 들어가 안정적으로 받아요.",
    "템포 구간에서 일정한 호흡과 페이스를 유지해요.",
    "짧은 고출력 구간의 반복 수행력을 키워요."],
  ["reset", "RESET · 기술과 회복", "강도·피로 조절", null,
    "데드리프트 변형 동작으로 자세를 다듬고 부담을 낮춰요.",
    "가벼운 중량으로 리프팅의 정밀도를 높여요.",
    "편안한 유산소 강도로 회복하고 기본 페이스를 점검해요.",
    "가벼운 강도로 움직임과 발의 반응을 연습해요."],
  ["load", "강도 끌어올리기", "근력·역치·출력 강화", null,
    "데드리프트의 반복 수를 낮추고 더 높은 중량에 적응해요.",
    "클린 앤 저크의 출력과 안정성을 높여요.",
    "역치 구간을 반복하며 지속 가능한 페이스를 발전시켜요.",
    "강한 인터벌에서 출력을 유지하는 능력을 키워요."],
  ["showtime", "ROTATION 01 · 스트렝스 평가", "첫 6주 리프팅 성과 확인", "strength",
    "Deadlift 5RM으로 첫 로테이션의 성장을 확인해요.",
    "Clean & Jerk 1RM으로 첫 로테이션의 성장을 확인해요.",
    "복합 동작 후에도 러닝 페이스를 유지하는 능력을 키워요.",
    "복합 동작과 에르그의 파워를 연결해요."],
  ["build", "새로운 리프팅 기준", "새 메인 종목 적응 · 카디오 진행", null,
    "벤치프레스의 안정적인 세팅과 반복 품질을 익혀요.",
    "스내치의 오버헤드 안정성과 캐치 기술을 익혀요.",
    "기본·템포·역치 페이스를 구분하며 후반 페이스를 높여요.",
    "강한 인터벌과 회복을 반복하며 파워 지구력을 키워요."],
  ["build", "균형 · 반응", "동작 변형과 협응", null,
    "덤벨 프레스 변형으로 좌우 균형과 안정성을 강화해요.",
    "가벼운 리프팅으로 빠른 반응과 정확한 동작을 연습해요.",
    "파트너와 함께 일정한 흐름과 페이스를 유지해요.",
    "다양한 짧은 스테이션에서 반응과 운동 수행력을 높여요."],
  ["load", "퍼포먼스 강화", "높은 강도에서 수행 유지", null,
    "벤치프레스의 반복 품질을 지키며 중량을 높여요.",
    "스내치의 높은 출력과 안정적인 성공 반복을 추구해요.",
    "템포와 역치 구간을 혼합해 지속 능력을 높여요.",
    "강한 구간에서 반복 출력을 유지하며 평가를 준비해요."],
  ["rehearsal", "실전 리허설", "평가 대비 동작·페이스 점검", null,
    "멈춤 동작을 활용해 벤치프레스의 정확한 제어를 점검해요.",
    "스내치의 파워와 바벨 사이클링을 연결해요.",
    "평가에 필요한 종목 전환과 페이스 전략을 연습해요.",
    "평가 전 강한 구간과 회복, 반복 수행을 점검해요."],
  ["showtime", "SHOWTIME · SWEAT 평가", "카디오 평가 · 스트렝스 피로 조절", "sweat",
    "벤치프레스의 속도를 유지하되 부담을 조절해 다음 주 평가를 준비해요.",
    "가벼운 스내치로 동작과 속도를 유지하며 부담을 조절해요.",
    "유산소 지속 능력과 복합 동작 수행의 성장을 확인해요.",
    "카디오 파워와 메트콘 수행 능력의 성장을 확인해요."],
  ["showtime", "SHOWTIME · STRENGTH 평가", "두 번째 리프팅 성과 확인 · SWEAT 조절", "strength",
    "Bench Press 5RM과 근지구력·짐네스틱 수행의 성장을 확인해요.",
    "Snatch 1RM과 바벨 사이클링 성과를 확인해요.",
    "부담을 조절하며 일정한 페이스와 팀 게임으로 시즌을 마무리해요.",
    "부담을 조절하고 팀 게임과 협동 수행으로 시즌을 마무리해요."],
];
const classKeys = ["gentle_strength", "bomb_strength", "gentle_sweat", "bomb_sweat"];
export const SEASON01_CYCLE = {
  id: "2027-b01", year: 2027, name: "SEASON 01", quarter: 1, number: 1,
  start: "2027-01-04", end: "2027-03-28", pauses: [],
  phases: rows.map(([phase]) => phase), rotations: SEASON01_ROTATIONS,
  weekPlans: rows.map(([, title, load, assessment, ...focus]) => ({
    title, load, assessment, classes: Object.fromEntries(classKeys.map((type, i) => [type, focus[i]])),
  })),
};
const goals = {
  gentle_strength: "기본 근력과 근지구력 강화",
  bomb_strength: "리프팅 기술과 최대 파워 향상",
  gentle_sweat: "장시간 유산소 지구력과 페이스 유지",
  bomb_sweat: "짧고 강한 카디오 파워와 반복 출력",
};
const prescriptions = {
  gentle_strength: "메인 리프팅 · 짐네스틱 · 근지구력·게임",
  bomb_strength: "메인 리프팅 · 기술·파워 · 메트콘·게임",
  gentle_sweat: "개인별 TT·보정 기록 기반 페이스 · 복합 유산소 · 게임",
  bomb_sweat: "짧은 고출력·회복 인터벌 · 복합 동작 · 게임",
};
export function season01Direction(position, type, name) {
  const focus = position?.weekPlan?.classes?.[type];
  if (!focus) return null;
  const rotation = position.rotation;
  const mainLift = rotation?.lifts[type] || null;
  const target = rotation?.tests[type] || null;
  const isAssessment = position.assessment === (mainLift ? "strength" : "sweat");
  return {
    name, part: null, mainLift, goal: goals[type], focus,
    prescription: mainLift ? `${mainLift} · ${prescriptions[type]}` : prescriptions[type],
    assessment: target,
    isAssessment,
  };
}
