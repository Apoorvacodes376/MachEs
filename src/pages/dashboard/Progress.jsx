import { useState, useEffect, useCallback } from 'react'
import { Flame, Snowflake, Star, Award, Zap, TrendingUp } from 'lucide-react'
import { supabase } from '../../lib/supabase'

function toDateStr(d) { return d.toISOString().slice(0, 10) }
function today() { return toDateStr(new Date()) }
function addDays(d, n) { const r = new Date(d); r.setDate(r.getDate() + n); return r }
function weekSunday(ds) { const d = new Date(ds); d.setDate(d.getDate() - d.getDay()); return toDateStr(d) }

function buildHeatmapWeeks(acts, freezes) {
  const end = new Date(); end.setHours(0, 0, 0, 0)
  const start = new Date(end)
  start.setDate(start.getDate() - start.getDay() - 52 * 7)
  const days = []
  let cur = new Date(start)
  while (cur <= end) {
    const ds = toDateStr(cur)
    days.push({ date: ds, active: acts.has(ds), freeze: freezes.has(ds) })
    cur = addDays(cur, 1)
  }
  const weeks = []
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7))
  return weeks
}

function computeStreaks(acts, freezes) {
  let d = new Date(today()), current = 0
  while (acts.has(toDateStr(d)) || freezes.has(toDateStr(d))) { current++; d = addDays(d, -1) }
  const sorted = [...acts].sort()
  let max = current, streak = 1
  for (let i = 1; i < sorted.length; i++) {
    const diff = (new Date(sorted[i]) - new Date(sorted[i - 1])) / 86400000
    if (diff === 1) { streak++; if (streak > max) max = streak } else streak = 1
  }
  return { current, max }
}

const MONTH_LABELS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']

export default function Progress({ user }) {
  const [acts, setActs] = useState(new Set())
  const [freezes, setFreezes] = useState(new Set())
  const [points, setPoints] = useState(0)
  const [freezeAvail, setFreezeAvail] = useState(0)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    if (!user) return
    setLoading(true)

    const [{ data: logs }, { data: fzRows }] = await Promise.all([
      supabase.from('points_log').select('created_at, points').eq('user_id', user.id),
      supabase.from('streak_freezes').select('*').eq('user_id', user.id),
    ])

    const actsSet = new Set()
    let total = 0
    ;(logs || []).forEach(l => { actsSet.add(l.created_at.slice(0, 10)); total += l.points })

    const fzSet = new Set()
    let avail = 0
    ;(fzRows || []).forEach(f => { if (f.used_on) fzSet.add(f.used_on); else avail++ })

    // Auto-consume freeze for yesterday if no activity
    const yesterday = toDateStr(addDays(new Date(), -1))
    if (!actsSet.has(yesterday) && !fzSet.has(yesterday) && avail > 0) {
      const weekSun = weekSunday(yesterday)
      const usedThisWeek = (fzRows || []).filter(f => f.used_on && weekSunday(f.used_on) === weekSun).length
      if (usedThisWeek < 2) {
        const unused = (fzRows || []).find(f => !f.used_on)
        if (unused) {
          await supabase.from('streak_freezes').update({ used_on: yesterday }).eq('id', unused.id)
          fzSet.add(yesterday)
          avail--
        }
      }
    }

    // Award freeze every 3 consecutive active days
    const todayStr = today()
    if (actsSet.has(todayStr) && avail < 2) {
      let streak3 = 0, check = new Date(todayStr)
      while (actsSet.has(toDateStr(check))) { streak3++; check = addDays(check, -1) }
      if (streak3 > 0 && streak3 % 3 === 0) {
        const { data: existing } = await supabase.from('streak_freezes')
          .select('id').eq('user_id', user.id).eq('earned_on', todayStr).is('used_on', null)
        if (!existing?.length) {
          await supabase.from('streak_freezes').insert({ user_id: user.id, earned_on: todayStr })
          avail++
        }
      }
    }

    setActs(actsSet)
    setFreezes(fzSet)
    setPoints(total)
    setFreezeAvail(Math.min(avail, 2))
    setLoading(false)
  }, [user])

  useEffect(() => { load() }, [load])

  async function checkIn() {
    if (acts.has(today())) return
    await supabase.from('points_log').insert({
      user_id: user.id, action: 'checkin', points: 5, created_at: new Date().toISOString()
    })
    load()
  }

  const weeks = buildHeatmapWeeks(acts, freezes)
  const { current, max } = computeStreaks(acts, freezes)
  const todayActive = acts.has(today())

  const monthLabels = []
  weeks.forEach((week, wi) => {
    if (week[0]) {
      const d = new Date(week[0].date)
      if (d.getDate() <= 7) monthLabels.push({ wi, label: MONTH_LABELS[d.getMonth()] })
    }
  })

  const badges = []
  for (let i = 10; i <= current; i += 10) badges.push(i)

  if (loading) return <div className="dash-loading">Loading…</div>

  return (
    <div className="dash-page">
      <h2 className="dash-page-title">Progress</h2>

      <div className="stats-row">
        {[
          { icon: <Flame size={22} color="#e63946" strokeWidth={1.8} />, num: current, label: 'Current Streak' },
          { icon: <Zap size={22} color="#f59e0b" strokeWidth={1.8} />, num: max, label: 'Max Streak' },
          { icon: <Star size={22} color="#a78bfa" strokeWidth={1.8} />, num: points, label: 'Total Points' },
          { icon: <Snowflake size={22} color="#60a5fa" strokeWidth={1.8} />, num: freezeAvail, label: 'Freezes Available' },
        ].map(({ icon, num, label }) => (
          <div key={label} className="stat-tile">
            {icon}
            <div>
              <div className="stat-tile-num">{num}</div>
              <div className="stat-tile-label">{label}</div>
            </div>
          </div>
        ))}
      </div>

      {badges.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          {badges.map(b => (
            <div key={b} className="badge-chip"><Award size={13} /> {b}-day streak</div>
          ))}
        </div>
      )}

      <div style={{ marginTop: 20 }}>
        <button className={`btn ${todayActive ? 'btn-ghost' : 'btn-primary'}`} onClick={checkIn} disabled={todayActive}>
          <Flame size={16} />
          {todayActive ? 'Checked in today ✓' : 'Check In (+5 pts)'}
        </button>
      </div>

      <div className="heatmap-card" style={{ marginTop: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
          <span style={{ fontWeight: 600, fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: 6 }}>
            <TrendingUp size={16} color="var(--accent)" /> Activity Heatmap
          </span>
          <div style={{ display: 'flex', gap: 4, alignItems: 'center', fontSize: '0.7rem', color: 'var(--text-muted)' }}>
            Less
            {[0,1,2,3,4].map(l => <div key={l} className={`hm-cell${l > 0 ? ` hm-l${l}` : ''}`} style={{ width: 10, height: 10 }} />)}
            More
            <div className="hm-cell hm-freeze" style={{ width: 10, height: 10 }} />
            Freeze
          </div>
        </div>

        <div style={{ marginBottom: 4, paddingLeft: 20, display: 'flex' }}>
          {weeks.map((_, wi) => {
            const ml = monthLabels.find(m => m.wi === wi)
            return <div key={wi} style={{ width: 14, flexShrink: 0, fontSize: '0.62rem', color: 'var(--text-muted)' }}>{ml?.label || ''}</div>
          })}
        </div>

        <div style={{ display: 'flex', gap: 2, overflowX: 'auto' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2, marginRight: 4 }}>
            {['S','M','T','W','T','F','S'].map((d, i) => (
              <div key={i} style={{ width: 12, height: 12, fontSize: '0.58rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{d}</div>
            ))}
          </div>
          {weeks.map((week, wi) => (
            <div key={wi} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {week.map((day, di) => (
                <div
                  key={di}
                  className={`hm-cell${day.active ? ' hm-l4' : ''}${day.freeze ? ' hm-freeze' : ''}`}
                  title={`${day.date}${day.freeze ? ' (freeze)' : ''}`}
                />
              ))}
            </div>
          ))}
        </div>
      </div>

      <div style={{ marginTop: 16, fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.7, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, padding: '12px 16px' }}>
        <strong style={{ color: 'var(--text)' }}>Points:</strong>{' '}
        Check-in +5 · Pomodoro +10 · Topic +5 · Unit done +15 · Timetable session +25 · Habit +5 · Attendance +5 · To-do +5
        <br />
        <strong style={{ color: 'var(--text)' }}>Streak Freeze:</strong>{' '}
        Earn 1 per 3 consecutive active days (max 2 held, max 2 used/week). Auto-applied on zero-activity days.
      </div>
    </div>
  )
}
