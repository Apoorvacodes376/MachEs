import { useState, useCallback } from 'react'
import { Save, Lock, Download, Trash2, User, Eye, EyeOff, AlertTriangle, Check, X } from 'lucide-react'
import * as XLSX from 'xlsx'
import { supabase } from '../../lib/supabase'

function ChipSelect({ options, value, onChange }) {
  return (
    <div className="chip-group">
      {options.map(opt => (
        <button key={opt} type="button" className={`chip${value === opt ? ' chip-active' : ''}`} onClick={() => onChange(opt)}>
          {opt}
        </button>
      ))}
    </div>
  )
}

/* Password field with show/hide toggle — defined at module level to prevent remount */
function PwField({ label, value, show, onToggleShow, onChange }) {
  return (
    <div className="form-group">
      <label>{label}</label>
      <div style={{ position: 'relative' }}>
        <input
          type={show ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          placeholder="••••••••"
          style={{ paddingRight: 44 }}
        />
        <button
          type="button"
          onClick={onToggleShow}
          style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', color: 'var(--text-muted)', padding: 4 }}
        >
          {show ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>
    </div>
  )
}

function SectionCard({ icon: Icon, title, children }) {
  return (
    <div className="card settings-section">
      <div className="settings-section-header">
        <Icon size={18} strokeWidth={1.8} color="var(--accent)" />
        <h3>{title}</h3>
      </div>
      {children}
    </div>
  )
}

/* ── Edit Profile ── */
function EditProfile({ user, profile }) {
  const [form, setForm] = useState({
    name: profile?.name || '',
    age: profile?.age || '',
    profession: profile?.profession || '',
    purpose: profile?.purpose || '',
    attendance_threshold: profile?.attendance_threshold || 75,
  })
  const [status, setStatus] = useState(null) // null | 'saving' | 'saved' | 'error'
  const [error, setError] = useState('')

  async function save(e) {
    e.preventDefault()
    setError(''); setStatus('saving')
    const { error: err } = await supabase.from('profiles').update({
      name: form.name.trim(),
      age: form.age ? parseInt(form.age) : null,
      profession: form.profession,
      purpose: form.purpose,
      attendance_threshold: parseInt(form.attendance_threshold) || 75,
      updated_at: new Date().toISOString(),
    }).eq('id', user.id)
    if (err) { setError(err.message); setStatus('error'); return }
    setStatus('saved')
    setTimeout(() => setStatus(null), 2500)
  }

  return (
    <SectionCard icon={User} title="Edit Profile">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
        <div className="dash-avatar" style={{ width: 48, height: 48, fontSize: '1.2rem', flexShrink: 0 }}>
          {form.name?.[0]?.toUpperCase() || 'U'}
        </div>
        <div>
          <div style={{ fontWeight: 600 }}>{form.name || 'User'}</div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{user.email}</div>
        </div>
      </div>
      {error && <div className="auth-error" style={{ marginBottom: 12 }}>{error}</div>}
      <form onSubmit={save}>
        <div className="form-group">
          <label>Full Name</label>
          <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Your name" />
        </div>
        <div className="form-group">
          <label>Age</label>
          <input type="number" min="10" max="100" value={form.age} onChange={e => setForm(f => ({ ...f, age: e.target.value }))} placeholder="e.g. 22" style={{ maxWidth: 120 }} />
        </div>
        <div className="form-group">
          <label>Profession</label>
          <ChipSelect options={['Student', 'Working Professional']} value={form.profession} onChange={v => setForm(f => ({ ...f, profession: v }))} />
        </div>
        <div className="form-group">
          <label>Purpose</label>
          <ChipSelect options={['Productivity', 'Exploring', 'Other']} value={form.purpose} onChange={v => setForm(f => ({ ...f, purpose: v }))} />
        </div>
        <div className="form-group">
          <label>Attendance Threshold (%)</label>
          <input type="number" min="0" max="100" value={form.attendance_threshold} onChange={e => setForm(f => ({ ...f, attendance_threshold: e.target.value }))} style={{ maxWidth: 120 }} />
        </div>
        <button type="submit" className="btn btn-primary" disabled={status === 'saving'}>
          {status === 'saved' ? <><Check size={15} /> Saved!</> : status === 'saving' ? 'Saving…' : <><Save size={15} /> Save Profile</>}
        </button>
      </form>
    </SectionCard>
  )
}

/* ── Change Password ── */
function ChangePassword({ user }) {
  const [form, setForm] = useState({ current: '', next: '', confirm: '' })
  const [show, setShow] = useState({ current: false, next: false, confirm: false })
  const [status, setStatus] = useState(null)
  const [error, setError] = useState('')

  // Detect Google-only account (no password provider)
  const isGoogleOnly = !user.identities?.some(i => i.provider === 'email')

  async function save(e) {
    e.preventDefault()
    setError(''); setStatus('saving')
    if (form.next.length < 6) { setError('New password must be at least 6 characters.'); setStatus(null); return }
    if (form.next !== form.confirm) { setError('Passwords do not match.'); setStatus(null); return }

    // Re-authenticate with current password first
    const { error: signInErr } = await supabase.auth.signInWithPassword({ email: user.email, password: form.current })
    if (signInErr) { setError('Current password is incorrect.'); setStatus(null); return }

    const { error: updateErr } = await supabase.auth.updateUser({ password: form.next })
    if (updateErr) { setError(updateErr.message); setStatus(null); return }
    setStatus('saved')
    setForm({ current: '', next: '', confirm: '' })
    setTimeout(() => setStatus(null), 2500)
  }

  if (isGoogleOnly) {
    return (
      <SectionCard icon={Lock} title="Change Password">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', background: 'var(--surface2)', borderRadius: 8, fontSize: '0.88rem', color: 'var(--text-muted)' }}>
          <Lock size={16} />
          Your account uses Google Sign-In — password change is not applicable.
        </div>
      </SectionCard>
    )
  }

  return (
    <SectionCard icon={Lock} title="Change Password">
      {error && <div className="auth-error" style={{ marginBottom: 12 }}>{error}</div>}
      <form onSubmit={save} style={{ maxWidth: 420 }}>
        <PwField
          label="Current Password"
          value={form.current}
          show={show.current}
          onToggleShow={() => setShow(s => ({ ...s, current: !s.current }))}
          onChange={e => setForm(f => ({ ...f, current: e.target.value }))}
        />
        <PwField
          label="New Password"
          value={form.next}
          show={show.next}
          onToggleShow={() => setShow(s => ({ ...s, next: !s.next }))}
          onChange={e => setForm(f => ({ ...f, next: e.target.value }))}
        />
        <PwField
          label="Confirm New Password"
          value={form.confirm}
          show={show.confirm}
          onToggleShow={() => setShow(s => ({ ...s, confirm: !s.confirm }))}
          onChange={e => setForm(f => ({ ...f, confirm: e.target.value }))}
        />
        <button type="submit" className="btn btn-primary" disabled={status === 'saving'}>
          {status === 'saved' ? <><Check size={15} /> Password Updated!</> : status === 'saving' ? 'Updating…' : <><Lock size={15} /> Update Password</>}
        </button>
      </form>
    </SectionCard>
  )
}

/* ── Export Data ── */
function ExportData({ user }) {
  const [loading, setLoading] = useState(false)

  const exportXlsx = useCallback(async () => {
    setLoading(true)
    try {
      const uid = user.id
      const [
        { data: profile },
        { data: subjects },
        { data: units },
        { data: topics },
        { data: timetables },
        { data: ttSessions },
        { data: calEvents },
        { data: pomSessions },
        { data: pointsLog },
        { data: freezes },
        { data: habits },
        { data: habitChecks },
        { data: attendance },
        { data: todos },
        { data: dailyLogs },
      ] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', uid).single(),
        supabase.from('subjects').select('*').eq('user_id', uid),
        supabase.from('units').select('*, subjects!inner(user_id)').eq('subjects.user_id', uid),
        supabase.from('topics').select('*, units!inner(subject_id, subjects!inner(user_id))').eq('units.subjects.user_id', uid),
        supabase.from('timetables').select('*').eq('user_id', uid),
        supabase.from('timetable_sessions').select('*, timetables!inner(user_id)').eq('timetables.user_id', uid),
        supabase.from('calendar_events').select('*').eq('user_id', uid),
        supabase.from('pomodoro_sessions').select('*').eq('user_id', uid),
        supabase.from('points_log').select('*').eq('user_id', uid),
        supabase.from('streak_freezes').select('*').eq('user_id', uid),
        supabase.from('habits').select('*').eq('user_id', uid),
        supabase.from('habit_checks').select('*').eq('user_id', uid),
        supabase.from('attendance').select('*').eq('user_id', uid),
        supabase.from('todos').select('*').eq('user_id', uid),
        supabase.from('daily_logs').select('*').eq('user_id', uid),
      ])

      const wb = XLSX.utils.book_new()

      const addSheet = (name, rows) => {
        if (!rows?.length) { XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['No data']]), name); return }
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), name)
      }

      // Profile
      if (profile) {
        const { id: _id, ...rest } = profile
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet([rest]), 'Profile')
      }

      // Subjects & Topics — flatten
      const subjectRows = (subjects || []).map(s => ({ subject: s.name, position: s.position, created_at: s.created_at }))
      addSheet('Subjects', subjectRows)

      const topicRows = (topics || []).map(t => ({
        topic: t.text,
        done: t.done,
        unit: t.units?.name,
        subject: t.units?.subjects?.name,
      }))
      addSheet('Topics', topicRows)

      // Timetables
      addSheet('Timetables', (timetables || []).map(t => ({ name: t.name, created_at: t.created_at })))
      addSheet('Timetable Sessions', (ttSessions || []).map(s => ({
        timetable: s.timetables?.name,
        subject: s.subject,
        day: ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][s.day],
        start: s.start_time,
        end: s.end_time,
      })))

      // Calendar
      addSheet('Calendar Events', (calEvents || []).map(e => ({ date: e.date, title: e.title, type: e.type, subject: e.subject })))

      // Pomodoro
      addSheet('Pomodoro Sessions', (pomSessions || []).map(s => ({ duration_mins: s.duration_mins, completed_at: s.completed_at })))

      // Points & Streaks
      addSheet('Points Log', (pointsLog || []).map(p => ({ action: p.action, points: p.points, date: p.created_at?.slice(0, 10) })))
      addSheet('Streak Freezes', (freezes || []).map(f => ({ earned_on: f.earned_on, used_on: f.used_on || 'unused' })))

      // Habits
      addSheet('Habits', (habits || []).map(h => ({ name: h.name, created_at: h.created_at })))
      addSheet('Habit Checks', (habitChecks || []).map(c => ({
        habit: (habits || []).find(h => h.id === c.habit_id)?.name || c.habit_id,
        date: c.date,
      })))

      // Attendance
      addSheet('Attendance', (attendance || []).map(a => ({
        subject: (subjects || []).find(s => s.id === a.subject_id)?.name || a.subject_id,
        week_start: a.week_start,
        held: a.held,
        attended: a.attended,
        pct: a.held > 0 ? Math.round((a.attended / a.held) * 100) + '%' : 'N/A',
      })))

      // To-Dos
      addSheet('To-Dos', (todos || []).map(t => ({ text: t.text, done: t.done, created_at: t.created_at })))

      // Daily Logs
      addSheet('My Day Logs', (dailyLogs || []).map(l => ({ date: l.date, content: l.content, updated_at: l.updated_at })))

      XLSX.writeFile(wb, `maches-export-${new Date().toISOString().slice(0, 10)}.xlsx`)
    } catch (err) {
      console.error('Export error:', err)
    }
    setLoading(false)
  }, [user])

  return (
    <SectionCard icon={Download} title="Export My Data">
      <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: 16, lineHeight: 1.6 }}>
        Download all your data as an Excel file (.xlsx) with separate sheets for each section — Profile, Subjects, Topics, Timetables, Calendar, Pomodoro, Points, Habits, Attendance, To-Dos, and Daily Logs.
      </p>
      <button className="btn btn-primary" onClick={exportXlsx} disabled={loading}>
        <Download size={16} />
        {loading ? 'Preparing export…' : 'Download My Data (.xlsx)'}
      </button>
    </SectionCard>
  )
}

/* ── Delete Account ── */
function DeleteAccount({ user }) {
  const [showModal, setShowModal] = useState(false)
  const [confirmText, setConfirmText] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function deleteAccount() {
    if (confirmText !== 'DELETE') return
    setLoading(true); setError('')
    try {
      const { error: fnErr } = await supabase.functions.invoke('delete-account', {
        body: { user_id: user.id }
      })
      if (fnErr) throw new Error(fnErr.message)
      await supabase.auth.signOut()
      window.location.href = '/'
    } catch (err) {
      setError(err.message || 'Deletion failed. Please try again.')
      setLoading(false)
    }
  }

  return (
    <>
      <SectionCard icon={Trash2} title="Delete Account">
        <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: 16, lineHeight: 1.6 }}>
          Permanently delete your account and all associated data. This action cannot be undone.
        </p>
        <button className="btn btn-danger" onClick={() => setShowModal(true)}>
          <Trash2 size={16} /> Delete My Account
        </button>
      </SectionCard>

      {showModal && (
        <div className="modal-overlay" onClick={() => { setShowModal(false); setConfirmText(''); setError('') }}>
          <div className="modal-card" onClick={e => e.stopPropagation()} style={{ maxWidth: 420 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ width: 40, height: 40, borderRadius: '50%', background: 'rgba(230,57,70,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <AlertTriangle size={20} color="var(--accent)" />
                </div>
                <h3 style={{ fontWeight: 700, fontSize: '1.05rem' }}>Delete Account</h3>
              </div>
              <button className="icon-btn" onClick={() => { setShowModal(false); setConfirmText(''); setError('') }}>
                <X size={18} />
              </button>
            </div>

            <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: 8, lineHeight: 1.6 }}>
              This will permanently delete your account, all subjects, topics, streaks, points, habits, attendance records, and every other piece of data. There is no recovery.
            </p>
            <p style={{ fontSize: '0.88rem', marginBottom: 16, lineHeight: 1.6 }}>
              Type <strong style={{ color: 'var(--accent)' }}>DELETE</strong> to confirm:
            </p>

            {error && <div className="auth-error" style={{ marginBottom: 12 }}>{error}</div>}

            <div className="form-group" style={{ marginBottom: 20 }}>
              <input
                value={confirmText}
                onChange={e => setConfirmText(e.target.value)}
                placeholder="Type DELETE here"
                autoFocus
                style={{ borderColor: confirmText === 'DELETE' ? 'var(--accent)' : undefined }}
              />
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                className="btn btn-danger"
                onClick={deleteAccount}
                disabled={confirmText !== 'DELETE' || loading}
                style={{ flex: 1 }}
              >
                <Trash2 size={15} />
                {loading ? 'Deleting…' : 'Permanently Delete'}
              </button>
              <button className="btn btn-ghost" onClick={() => { setShowModal(false); setConfirmText(''); setError('') }}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

/* ── Main Settings Page ── */
export default function SettingsPage({ user, profile }) {
  return (
    <div className="dash-page">
      <h2 className="dash-page-title">Settings</h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 580 }}>
        <EditProfile user={user} profile={profile} />
        <ChangePassword user={user} />
        <ExportData user={user} />
        <DeleteAccount user={user} />
      </div>
    </div>
  )
}
