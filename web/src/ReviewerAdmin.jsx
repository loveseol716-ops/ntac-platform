import { useEffect, useMemo, useState } from 'react'
import { supabase } from './lib/supabase.js'
import {
  getReviewerPostDeadlines,
  getReviewerWeeks,
  REVIEWER_PROGRAMS,
} from './reviewerProgress.js'
import './ReviewerProgram.css'

function dateLabel(value) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('ko-KR', { month: 'numeric', day: 'numeric' })
    .format(new Date(`${value}T00:00:00`))
}

export default function ReviewerAdmin({ profiles = [] }) {
  const [enrollments, setEnrollments] = useState([])
  const [attendance, setAttendance] = useState([])
  const [posts, setPosts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function load() {
    setLoading(true)
    setError('')
    const [enrollmentResult, attendanceResult, postResult] = await Promise.all([
      supabase.from('reviewer_enrollments').select('*').order('created_at', { ascending: false }),
      supabase.from('reviewer_weekly_attendance').select('user_id,week_number,completed,marked_at'),
      supabase.from('reviewer_post_completions').select('user_id,post_number,completed,marked_at'),
    ])
    const firstError = enrollmentResult.error || attendanceResult.error || postResult.error
    if (firstError) setError(firstError.message || '리뷰어 현황을 불러오지 못했어요.')
    else {
      setEnrollments(enrollmentResult.data || [])
      setAttendance(attendanceResult.data || [])
      setPosts(postResult.data || [])
    }
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const profilesById = useMemo(
    () => new Map(profiles.map((profile) => [profile.id, profile])),
    [profiles],
  )

  return (
    <section className="reviewer-admin">
      <div className="reviewer-section-heading">
        <div>
          <h2>리뷰어 활동 현황판</h2>
          <p>회원 통합 관리에서 공식 리뷰어 서비스를 연결하고, 활동 표시를 확인하세요.</p>
        </div>
        <button type="button" className="reviewer-secondary-button" onClick={load} disabled={loading}>
          새로고침
        </button>
      </div>

      {error && <p role="alert" className="reviewer-alert">{error}</p>}
      {loading && <p>현황을 불러오고 있어요.</p>}

      <div className="reviewer-admin-list">
        {!loading && enrollments.map((enrollment) => {
          const profile = profilesById.get(enrollment.user_id)
          const memberAttendance = attendance.filter((row) => row.user_id === enrollment.user_id && row.completed)
          const memberPosts = posts.filter((row) => row.user_id === enrollment.user_id && row.completed)
          const weeks = getReviewerWeeks(enrollment.starts_on)
          const deadlines = getReviewerPostDeadlines(enrollment.starts_on)
          const program = REVIEWER_PROGRAMS.find((item) => item.id === enrollment.program_id)
          return (
            <article className="reviewer-admin-card" key={enrollment.user_id}>
              <div className="reviewer-admin-card-head">
                <div>
                  <strong>{profile?.full_name || '회원 계정'}</strong>
                  <span>{program?.label || enrollment.program_id} · {dateLabel(enrollment.starts_on)}–{dateLabel(enrollment.ends_on)} · {enrollment.active ? '이용 중' : '이용 중지'}</span>
                  <small>{profile?.email || enrollment.user_id}</small>
                </div>
                <div className="reviewer-admin-progress">
                  <b>{memberAttendance.length}/12 출석</b>
                  <b>{memberPosts.length}/3 게시물</b>
                </div>
              </div>
              <details>
                <summary>주차별 기록 보기</summary>
                <div className="reviewer-admin-weeks">
                  {weeks.map((week) => {
                    const done = memberAttendance.some((row) => row.week_number === week.weekNumber)
                    return <span className={done ? 'is-complete' : ''} key={week.weekNumber}>{week.weekNumber}주 {done ? '완료' : '미표시'}</span>
                  })}
                </div>
                <div className="reviewer-admin-posts">
                  {deadlines.map((post) => {
                    const done = memberPosts.some((row) => row.post_number === post.postNumber)
                    return <span className={done ? 'is-complete' : ''} key={post.postNumber}>{post.postNumber}차 · {dateLabel(post.dueDate)} · {done ? '완료' : '미표시'}</span>
                  })}
                </div>
              </details>
            </article>
          )
        })}
        {!loading && !error && !enrollments.length && <p className="reviewer-empty">공식 리뷰어 서비스가 연결된 계정이 없습니다.</p>}
      </div>
    </section>
  )
}
