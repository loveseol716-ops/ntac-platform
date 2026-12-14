import assert from 'node:assert/strict'
import { memberServiceState, serviceLabels } from '../web/src/management/memberServices.js'
import {
  canMarkReviewerWeek,
  getReviewerPostDeadlines,
  getReviewerWeeks,
} from '../web/src/reviewerProgress.js'

const weeks = getReviewerWeeks('2027-01-04')
assert.equal(weeks.length, 12)
assert.deepEqual(weeks[0], {
  weekNumber: 1,
  startsOn: '2027-01-04',
  endsOn: '2027-01-10',
})
assert.deepEqual(weeks[11], {
  weekNumber: 12,
  startsOn: '2027-03-22',
  endsOn: '2027-03-28',
})
assert.deepEqual(
  getReviewerPostDeadlines('2027-01-04').map((post) => post.dueDate),
  ['2027-01-31', '2027-02-28', '2027-03-28'],
)
assert.equal(canMarkReviewerWeek(weeks[0], '2027-01-03', '2027-03-28'), false)
assert.equal(canMarkReviewerWeek(weeks[0], '2027-01-04', '2027-03-28'), true)
assert.equal(canMarkReviewerWeek(weeks[11], '2027-03-29', '2027-03-28'), false)
assert.deepEqual(getReviewerWeeks('invalid'), [])
console.log('Reviewer tracking dates and availability checks passed.')

const reviewerState = memberServiceState(
  { ntac_enabled: false, assigned_coach_id: null },
  null,
  { active: true },
  {
    active: true,
    program_id: 'gentle_strength',
    starts_on: '2027-01-04',
    ends_on: '2027-03-28',
  },
)
assert.equal(reviewerState.reviewer, true)
assert.equal(reviewerState.group, true)
assert.deepEqual(serviceLabels(reviewerState), ['그룹수업', '공식 리뷰어'])
assert.equal(reviewerState.reviewer_program_id, 'gentle_strength')
console.log('Reviewer service mapping checks passed.')
