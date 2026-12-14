export const REVIEWER_PROGRAMS = [
  { id: 'gentle_strength', label: 'Gentle Strength' },
  { id: 'gentle_sweat', label: 'Gentle Sweat' },
  { id: 'bomb_sweat', label: 'Bomb Sweat' },
  { id: 'bomb_strength', label: 'Bomb Strength' },
]

export const REVIEWER_WEEK_COUNT = 12

function parseDateKey(value) {
  const [year, month, day] = String(value || '').slice(0, 10).split('-').map(Number)
  if (!year || !month || !day) return null
  const date = new Date(year, month - 1, day)
  return Number.isNaN(date.getTime()) ? null : date
}

function toDateKey(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function addDays(date, days) {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

export function getReviewerWeeks(startsOn, count = REVIEWER_WEEK_COUNT) {
  const start = parseDateKey(startsOn)
  if (!start) return []
  return Array.from({ length: count }, (_, index) => {
    const weekStart = addDays(start, index * 7)
    const weekEnd = addDays(weekStart, 6)
    return {
      weekNumber: index + 1,
      startsOn: toDateKey(weekStart),
      endsOn: toDateKey(weekEnd),
    }
  })
}

export function getReviewerPostDeadlines(startsOn) {
  const weeks = getReviewerWeeks(startsOn)
  return [4, 8, 12]
    .map((weekNumber, index) => ({
      postNumber: index + 1,
      weekNumber,
      dueDate: weeks[weekNumber - 1]?.endsOn || '',
    }))
    .filter((post) => post.dueDate)
}

export function canMarkReviewerWeek(week, currentDate, endsOn) {
  return Boolean(
    week &&
      currentDate >= week.startsOn &&
      currentDate <= endsOn,
  )
}

export function countReviewerProgress(rows, key) {
  return (rows || []).filter((row) => row.completed === true && row[key] !== undefined).length
}
