import { useEffect, useMemo, useState } from 'react'
import { supabase } from './lib/supabase.js'
import { getLocalDateKey } from './data/memberAccess.js'
import {
  canMarkReviewerWeek,
  getReviewerPostDeadlines,
  getReviewerWeeks,
  REVIEWER_PROGRAMS,
} from './reviewerProgress.js'
import './ReviewerProgram.css'

function formatDate(value) {
  if (!value) return ''
  return new Intl.DateTimeFormat('ko-KR', {
    month: 'long',
    day: 'numeric',
  }).format(new Date(`${value}T00:00:00`))
}

function ReviewerMember({ profile, enrollment }) {
  const [attendance, setAttendance] = useState([])
  const [posts, setPosts] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const today = getLocalDateKey()

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      setError('')
      const [attendanceResult, postResult] = await Promise.all([
        supabase.from('reviewer_weekly_attendance')
          .select('week_number,completed,marked_at')
          .eq('user_id', profile.id),
        supabase.from('reviewer_post_completions')
          .select('post_number,completed,marked_at')
          .eq('user_id', profile.id),
      ])
      if (!active) return
      const firstError = attendanceResult.error || postResult.error
      if (firstError) setError(firstError.message || '리뷰어 기록을 불러오지 못했어요.')
      else {
        setAttendance(attendanceResult.data || [])
        setPosts(postResult.data || [])
      }
      setLoading(false)
    }
    load()
    return () => { active = false }
  }, [profile.id])

  const weeks = useMemo(
    () => getReviewerWeeks(enrollment.starts_on),
    [enrollment.starts_on],
  )
  const deadlines = useMemo(
    () => getReviewerPostDeadlines(enrollment.starts_on),
    [enrollment.starts_on],
  )
  const program = REVIEWER_PROGRAMS.find((item) => item.id === enrollment.program_id)
  const attendanceCount = attendance.filter((row) => row.completed).length
  const postCount = posts.filter((row) => row.completed).length

  async function saveMark(table, keyName, keyValue, currentlyComplete) {
    const key = table + '-' + keyValue
    setSaving(key)
    setError('')
    setNotice('')

    let saveError = null
    if (currentlyComplete) {
      const { data, error } = await supabase.from(table)
        .update({ completed: false, marked_at: null })
        .eq('user_id', profile.id)
        .eq(keyName, keyValue)
        .select(keyName)
      saveError = error
      if (!error && !data?.length) {
        setError('완료 표시를 취소하지 못했어요. 활동 서비스가 활성 상태인지 확인해 주세요.')
        setSaving('')
        return
      }
    } else {
      const { error } = await supabase.from(table).upsert({
        user_id: profile.id,
        [keyName]: keyValue,
        completed: true,
        marked_at: new Date().toISOString(),
      }, { onConflict: 'user_id,' + keyName })
      saveError = error
    }

    if (saveError) {
      setError(saveError.message || '저장하지 못했어요. 다시 시도해 주세요.')
    } else {
      const { data, error: readError } = await supabase.from(table)
        .select(keyName + ',completed,marked_at')
        .eq('user_id', profile.id)
      if (readError) setError(readError.message || '저장된 기록을 확인하지 못했어요.')
      else if (table === 'reviewer_weekly_attendance') setAttendance(data || [])
      else setPosts(data || [])
      setNotice(currentlyComplete ? '완료 표시를 취소했어요.' : '완료로 기록했어요.')
    }
    setSaving('')
  }

  if (!enrollment?.active) {
    return <section className="reviewer-page"><p className="reviewer-alert">현재 이용 중인 리뷰어 서비스가 없습니다.</p></section>
  }

  return (
    <section className="reviewer-page">
      <header className="reviewer-heading">
        <p className="reviewer-eyebrow">NOLTO OFFICIAL REVIEWER</p>
        <h1>리뷰어 활동</h1>
        <p>{profile.full_name || '회원'}님, 출석과 게시물 진행 상황을 직접 체크해 주세요.</p>
      </header>

      <div className="reviewer-overview">
        <div>
          <span>선택 프로그램</span>
          <strong>{program?.label || enrollment.program_id}</strong>
        </div>
        <div>
          <span>활동 기간</span>
          <strong>{formatDate(enrollment.starts_on)} – {formatDate(enrollment.ends_on)}</strong>
        </div>
        <div className="reviewer-progress">
          <span>출석</span>
          <strong>{attendanceCount} / 12주</strong>
        </div>
        <div className="reviewer-progress">
          <span>게시물</span>
          <strong>{postCount} / 3건</strong>
        </div>
      </div>

      {error && <p role="alert" className="reviewer-alert">{error}</p>}
      {notice && <p role="status" className="reviewer-notice">{notice}</p>}

      <section className="reviewer-section">
        <div className="reviewer-section-heading">
          <div>
            <h2>주차별 출석</h2>
            <p>운톡에서 예약·출석한 뒤, 해당 주의 완료 버튼을 눌러주세요.</p>
          </div>
          <strong>{attendanceCount}/12</strong>
        </div>
        <div className="reviewer-week-list">
          {weeks.map((week) => {
            const row = attendance.find((item) => item.week_number === week.weekNumber)
            const complete = row?.completed === true
            const available = canMarkReviewerWeek(week, today, enrollment.ends_on)
            const busy = saving === `reviewer_weekly_attendance-${week.weekNumber}`
            return (
              <article className={`reviewer-week-card ${complete ? 'is-complete' : ''}`} key={week.weekNumber}>
                <div className="reviewer-week-copy">
                  <strong>{week.weekNumber}주차</strong>
                  <span>{formatDate(week.startsOn)} – {formatDate(week.endsOn)}</span>
                  <small>{complete ? '출석 완료로 표시했어요' : available ? '이번 주 참여 후 완료를 표시해 주세요' : '아직 시작 전이에요'}</small>
                </div>
                <button
                  type="button"
                  className={complete ? 'reviewer-secondary-button' : 'reviewer-primary-button'}
                  disabled={loading || busy || !available}
                  onClick={() => saveMark('reviewer_weekly_attendance', 'week_number', week.weekNumber, complete)}
                >
                  {busy ? '저장 중…' : complete ? '표시 취소' : '출석 완료'}
                </button>
              </article>
            )
          })}
        </div>
      </section>

      <section className="reviewer-section">
        <div className="reviewer-section-heading">
          <div>
            <h2>게시물 등록</h2>
            <p>공개 게시물을 올린 뒤 직접 완료 표시를 해주세요.</p>
          </div>
          <strong>{postCount}/3</strong>
        </div>
        <div className="reviewer-post-list">
          {deadlines.map((post) => {
            const row = posts.find((item) => item.post_number === post.postNumber)
            const complete = row?.completed === true
            const busy = saving === `reviewer_post_completions-${post.postNumber}`
            const available = today >= enrollment.starts_on && today <= enrollment.ends_on
            return (
              <article className={`reviewer-post-card ${complete ? 'is-complete' : ''}`} key={post.postNumber}>
                <div className="reviewer-week-copy">
                  <strong>{post.weekNumber}주차 후기 · {post.postNumber}/3</strong>
                  <span>게시 기한 {formatDate(post.dueDate)}</span>
                  <small>{complete ? '게시 완료로 표시했어요' : '게시물 업로드 후 완료를 표시해 주세요'}</small>
                </div>
                <button
                  type="button"
                  className={complete ? 'reviewer-secondary-button' : 'reviewer-primary-button'}
                  disabled={loading || busy || !available}
                  onClick={() => saveMark('reviewer_post_completions', 'post_number', post.postNumber, complete)}
                >
                  {busy ? '저장 중…' : complete ? '표시 취소' : '게시물 등록 완료'}
                </button>
              </article>
            )
          })}
        </div>
        <p className="reviewer-footnote">게시물에는 놀토짐에서 무료 수업을 제공받았다는 내용을 표시해 주세요.</p>
      </section>
    </section>
  )
}

export default ReviewerMember
