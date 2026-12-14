import { Fragment, useEffect, useMemo, useState } from 'react'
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
    .format(new Date(value + 'T00:00:00'))
}

function ProgressBar({ value, total, label }) {
  const percent = total ? Math.min(100, (value / total) * 100) : 0
  return (
    <div className="reviewer-board-progress" aria-label={label}>
      <strong>{value}/{total}</strong>
      <div className="reviewer-board-track">
        <span style={{ width: percent + '%' }} />
      </div>
    </div>
  )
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
      <div className="reviewer-admin-heading">
        <div>
          <p className="reviewer-eyebrow">REVIEWER PROGRAM</p>
          <h2>리뷰어 활동 현황판</h2>
          <p>출석과 게시물은 리뷰어가 활동 현황판에서 직접 체크합니다.</p>
        </div>
        <button type="button" className="reviewer-secondary-button" onClick={load} disabled={loading}>
          {loading ? '불러오는 중…' : '새로고침'}
        </button>
      </div>

      {error && <p role="alert" className="reviewer-alert">{error}</p>}

      <div className="reviewer-board-wrap">
        <table className="reviewer-board-table">
          <thead>
            <tr>
              <th scope="col">리뷰어</th>
              <th scope="col">프로그램</th>
              <th scope="col">활동 기간</th>
              <th scope="col">출석</th>
              <th scope="col">게시물</th>
              <th scope="col">주차별 기록</th>
            </tr>
          </thead>
          <tbody>
            {!loading && enrollments.map((enrollment) => {
              const profile = profilesById.get(enrollment.user_id)
              const memberAttendance = attendance.filter((row) => row.user_id === enrollment.user_id && row.completed)
              const memberPosts = posts.filter((row) => row.user_id === enrollment.user_id && row.completed)
              const weeks = getReviewerWeeks(enrollment.starts_on)
              const deadlines = getReviewerPostDeadlines(enrollment.starts_on)
              const program = REVIEWER_PROGRAMS.find((item) => item.id === enrollment.program_id)
              return (
                <Fragment key={enrollment.user_id}>
                  <tr className={enrollment.active ? '' : 'is-inactive'}>
                    <td>
                      <strong>{profile?.full_name || '회원 계정'}</strong>
                      <small className="reviewer-board-subline">{profile?.email || enrollment.user_id}</small>
                    </td>
                    <td>{program?.label || enrollment.program_id}</td>
                    <td>
                      {dateLabel(enrollment.starts_on)}–{dateLabel(enrollment.ends_on)}
                      <span className={'reviewer-board-status ' + (enrollment.active ? 'is-active' : '')}>
                        {enrollment.active ? '이용 중' : '이용 중지'}
                      </span>
                    </td>
                    <td><ProgressBar value={memberAttendance.length} total={12} label="출석 진행률" /></td>
                    <td><ProgressBar value={memberPosts.length} total={3} label="게시물 진행률" /></td>
                    <td>
                      <details className="reviewer-board-details">
                        <summary>상세 보기</summary>
                        <div className="reviewer-board-detail-groups">
                          <div>
                            <b>출석 주차</b>
                            <div className="reviewer-admin-weeks">
                              {weeks.map((week) => {
                                const done = memberAttendance.some((row) => row.week_number === week.weekNumber)
                                return <span className={done ? 'is-complete' : ''} key={week.weekNumber}>{week.weekNumber}주 {done ? '완료' : '미표시'}</span>
                              })}
                            </div>
                          </div>
                          <div>
                            <b>게시물 기한</b>
                            <div className="reviewer-admin-posts">
                              {deadlines.map((post) => {
                                const done = memberPosts.some((row) => row.post_number === post.postNumber)
                                return <span className={done ? 'is-complete' : ''} key={post.postNumber}>{post.postNumber}차 · {dateLabel(post.dueDate)} · {done ? '완료' : '미표시'}</span>
                              })}
                            </div>
                          </div>
                        </div>
                      </details>
                    </td>
                  </tr>
                </Fragment>
              )
            })}
          </tbody>
        </table>
        {!loading && !error && !enrollments.length && (
          <p className="reviewer-empty">공식 리뷰어 서비스가 연결된 계정이 없습니다.</p>
        )}
        {loading && <p className="reviewer-empty">활동 현황을 불러오고 있어요.</p>}
      </div>
    </section>
  )
}
