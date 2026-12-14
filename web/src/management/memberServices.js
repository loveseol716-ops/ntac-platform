export const SERVICES = [
  { id: "pt", label: "PT", description: "개인 수업 예약 · 횟수권 · 운동 일지" },
  {
    id: "ntac",
    label: "NTAC",
    description: "훈련 프로그램 · 평가 · 주간 리포트",
  },
  {
    id: "group",
    label: "그룹수업",
    description: "오늘 운동 · 추천 중량 · 수업 기록",
  },
  {
    id: "reviewer",
    label: "공식 리뷰어",
    description: "그룹수업 자동 이용 · 출석 및 게시물 활동 현황판",
  },
];
export function memberServiceState(profile, ptMember, groupMember, reviewerEnrollment) {
  return {
    ntac: profile.ntac_enabled === true,
    pt: ptMember?.active === true,
    group: groupMember?.active === true,
    reviewer: reviewerEnrollment?.active === true,
    reviewer_program_id: reviewerEnrollment?.program_id || null,
    reviewer_starts_on: reviewerEnrollment?.starts_on || null,
    reviewer_ends_on: reviewerEnrollment?.ends_on || null,
    ntac_coach_id: profile.assigned_coach_id || null,
    pt_coach_id: ptMember?.coach_id || null,
  };
}
export const serviceLabels = (state) =>
  SERVICES.filter((s) => state[s.id]).map((s) => s.label);
