import { useEffect, useMemo, useState } from 'react'
import { supabase } from './lib/supabase.js'
import {
  getReviewerPostDeadlines,
  getReviewerWeeks,
  REVIEWER_PROGRAMS,
} from './reviewerProgress.js'
import './ReviewerProgram.css'

const DEFAULT_START = '2027-01-04'
const DEFAULT_END = '2027-03-28'

function dateLabel(value) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('ko-KR', { month: 'numeric', day: 'numeric' })
    .format(new Date(`${value}T00:00:00`))
}

export default function ReviewerAdmin({ profiles = [] }) {
  const [enrollments, setEnrollments] = useState([])
  const [attendance, setAttendance] = useState([])
  const [posts, setPosts] = useState([])
  const [userId, setUserId] = useState('')
  const [programId, setProgramId] = useState(REVIEWER_PROGRAMS[0].id)
  const [startsOn, setStartsOn] = useState(DEFAULT_START)
  const [endsOn, setEndsOn] = useState(DEFAULT_END)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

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
  const availableProfiles = profiles.filter((profile) =>
    profile.role === 'member' &&
    !enrollments.some((item) => item.user_id === profile.id),
  )

  async function addReviewer(event) {
    event.preventDefault()
    if (!userId || busy) return
    setBusy(true)
    setError('')
    setNotice('')
    const { error: saveError } = await supabase.from('reviewer_enrollments').insert({
      user_id: userId,
      program_id: programId,
      starts_on: startsOn,
      ends_on: endsOn,
      active: true,
    })
    if (saveError) setError(saveError.message || '리뷰어를 등록하지 못했어요.')
    else {
      setUserId('')
      setNotice('리뷰어 서비스를 등록했어요.')
      await load()
    }
    setBusy(false)
  }

  async function toggleActive(enrollment) {
    setBusy(true)
    setError('')
    setNotice('')
    const { error: updateError } = await supabase.from('reviewer_enrollments')
      .update({ active: !enrollment.active })
      .eq('user_id', enrollment.user_id)
    if (updateError) setError(updateError.message || '상태를 변경하지 못했어요.')
    else {
      setNotice(enrollment.active ? '리뷰어 이용을 중지했어요.' : '리뷰어 이용을 다시 활성화했어요.')
      await load()
    }
    setBusy(false)
  }

  return (
    <section className="reviewer-admin">
      <div className="reviewer-section-heading">
        <div>
          <h2>공식 리뷰어 현황</h2>
          <p>회원이 직접 표시한 출석·게시물 완료 현황입니다.</p>
        </div>
        <button type="button" className="reviewer-secondary-button" onClick={load} disabled={loading || busy}>
          새로고침
        </button>
      </div>

      {error && <p role="alert" className="reviewer-alert">{error}</p>}
      {notice && <p role="status" className="reviewer-notice">{notice}</p>}

      <form className="reviewer-enroll-form" onSubmit={addReviewer}>
        <h3>리뷰어 서비스 연결</h3>
        <p>NTAC에 가입한 계정을 선택해 리뷰어 전용 화면을 연결하세요.</p>
        <div className="reviewer-form-grid">
          <label>
            가입 계정
            <select required value={userId} onChange={(event) => setUserId(event.target.value)}>
              <option value="">회원 선택</option>
              {availableProfiles.map((profile) => (
                <option key={profile.id} value={profile.id}>
                  {profile.full_name || '이름 없음'} · {profile.email}
                </option>
              ))}
            </select>
          </label>
          <label>
            프로그램
            <select value={programId} onChange={(event) => setProgramId(event.target.value)}>
              {REVIEWER_PROGRAMS.map((program) => <option key={program.id} value={program.id}>{program.label}</option>)}
            </select>
          </label>
          <label>
            시작일
            <input type="date" required value={startsOn} onChange={(event) => setStartsOn(event.target.value)} />
          </label>
          <label>
            종료일
            <input type="date" required value={endsOn} onChange={(event) => setEndsOn(event.target.value)} />
          </label>
        </div>
        <button type="submit" className="reviewer-primary-button" disabled={busy || !availableProfiles.length}>
          {busy ? '저장 중…' : '리뷰어 연결'}
        </button>
        {!availableProfiles.length && <small>연결할 수 있는 미등록 회원이 없습니다.</small>}
      </form>

      <div className="reviewer-admin-list">
        {loading ? <p>현황을 불러오고 있어요.</p> : enrollments.map((enrollment) => {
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
                  <span>{program?.label || enrollment.program_id} · {dateLabel(enrollment.starts_on)}–{dateLabel(enrollment.ends_on)}</span>
                  <small>{profile?.email || enrollment.user_id}</small>
                </div>
                <div className="reviewer-admin-progress">
                  <b>{memberAttendance.length}/12 출석</b>
                  <b>{memberPosts.length}/3 게시물</b>
                  <button type="button" className="reviewer-secondary-button" disabled={busy} onClick={() => toggleActive(enrollment)}>
                    {enrollment.active ? '이용 중지' : '다시 활성화'}
                  </button>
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
        {!loading && !enrollments.length && <p className="reviewer-empty">아직 연결된 리뷰어가 없습니다.</p>}
      </div>
    </section>
  )
}
