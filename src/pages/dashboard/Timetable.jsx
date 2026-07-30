import { useState, useEffect, useCallback } from 'react'
import { Plus, Trash2, Layers, Check } from 'lucide-react'
import { supabase } from '../../lib/supabase'

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const COLORS = ['#e63946','#3b82f6','#22c55e','#f59e0b','#a78bfa','#ec4899','#14b8a6']

async function logPoints(userId, action, pts) {
  await supabase.from('points_log').insert({ user_id: userId, action, points: pts, created_at: new Date().toISOString() })
}

export default function Timetable({ user }) {
  const [timetables, setTimetables] = useState([])
  const [active, setActive] = useState(null)
  const [sessions, setSessions] = useState([])
  const [loading, setLoading] = useState(true)
  const [showAdd, setShowAdd] = useState(false)
  const [newTT, setNewTT] = useState('')
  const [showAddSession, setShowAddSession] = useState(false)
  const [sessionForm, setSessionForm] = useState({ subject: '', day: 1, start: '09:00', end: '10:00', color: COLORS[0] })
  const [completedToday, setCompletedToday] = useState(new Set())

  const load = useCallback(async () => {
    if (!user) return
    setLoading(true)
    const { data: tts } = await supabase.from('timetables').select('*').eq('user_id', user.id).order('created_at')
    setTimetables(tts || [])
    if (tts?.length && !active) setActive(tts[0].id)
    setLoading(false)
  }, [user, active])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    if (!active) return
    supabase.from('timetable_sessions').select('*').eq('timetable_id', active).order('day').order('start_time')
      .then(({ data }) => setSessions(data || []))
  }, [active])

  async function addTimetable() {
    if (!newTT.trim()) return
    const { data } = await supabase.from('timetables').insert({ user_id: user.id, name: newTT.trim() }).select().single()
    if (data) { setActive(data.id); setNewTT(''); setShowAdd(false) }
    load()
  }

  async function deleteTimetable(id) {
    await supabase.from('timetables').delete().eq('id', id)
    setActive(null)
    load()
  }

  async function addSession() {
    if (!sessionForm.subject.trim()) return
    await supabase.from('timetable_sessions').insert({
      timetable_id: active,
      subject: sessionForm.subject,
      day: sessionForm.day,
      start_time: sessionForm.start,
      end_time: sessionForm.end,
      color: sessionForm.color,
    })
    setShowAddSession(false)
    setSessionForm({ subject: '', day: 1, start: '09:00', end: '10:00', color: COLORS[0] })
    const { data } = await supabase.from('timetable_sessions').select('*').eq('timetable_id', active).order('day').order('start_time')
    setSessions(data || [])
  }

  async function deleteSession(id) {
    await supabase.from('timetable_sessions').delete().eq('id', id)
    setSessions(s => s.filter(x => x.id !== id))
  }

  async function markSessionDone(sessionId) {
    if (completedToday.has(sessionId)) return
    await logPoints(user.id, 'timetable_session', 25)
    setCompletedToday(s => new Set([...s, sessionId]))
  }

  if (loading) return <div className="dash-loading">Loading…</div>

  return (
    <div className="dash-page">
      <div className="dash-page-header">
        <h2 className="dash-page-title">Timetable</h2>
        <button className="btn btn-primary" onClick={() => setShowAdd(a => !a)}>
          <Plus size={16} /> New Timetable
        </button>
      </div>

      {showAdd && (
        <div className="card" style={{ marginBottom: 16, display: 'flex', gap: 10 }}>
          <input value={newTT} onChange={e => setNewTT(e.target.value)} placeholder="Timetable name"
            onKeyDown={e => e.key === 'Enter' && addTimetable()} style={{ flex: 1 }} autoFocus />
          <button className="btn btn-primary" onClick={addTimetable}>Create</button>
          <button className="btn btn-ghost" onClick={() => setShowAdd(false)}>Cancel</button>
        </div>
      )}

      {timetables.length === 0 && (
        <div className="empty-state">
          <Layers size={40} strokeWidth={1.2} color="var(--text-muted)" />
          <p>No timetables yet. Create one above.</p>
        </div>
      )}

      {timetables.length > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20, flexWrap: 'wrap' }}>
          <div className="chip-group" style={{ flex: 1 }}>
            {timetables.map(tt => (
              <button key={tt.id} className={`chip${active === tt.id ? ' chip-active' : ''}`} onClick={() => setActive(tt.id)}>
                {tt.name}
              </button>
            ))}
          </div>
          {active && (
            <button className="icon-btn danger" onClick={() => deleteTimetable(active)} title="Delete timetable">
              <Trash2 size={15} />
            </button>
          )}
        </div>
      )}

      {active && (
        <>
          <button className="btn btn-primary" style={{ marginBottom: 16 }} onClick={() => setShowAddSession(a => !a)}>
            <Plus size={16} /> Add Session
          </button>

          {showAddSession && (
            <div className="card" style={{ marginBottom: 16 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 12 }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Subject / Activity</label>
                  <input value={sessionForm.subject} onChange={e => setSessionForm(f => ({ ...f, subject: e.target.value }))} placeholder="e.g. Math" autoFocus />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Day</label>
                  <select value={sessionForm.day} onChange={e => setSessionForm(f => ({ ...f, day: parseInt(e.target.value) }))}>
                    {DAYS.map((d, i) => <option key={i} value={i}>{d}</option>)}
                  </select>
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Start</label>
                  <input type="time" value={sessionForm.start} onChange={e => setSessionForm(f => ({ ...f, start: e.target.value }))} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>End</label>
                  <input type="time" value={sessionForm.end} onChange={e => setSessionForm(f => ({ ...f, end: e.target.value }))} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Color</label>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                    {COLORS.map(c => (
                      <button key={c} onClick={() => setSessionForm(f => ({ ...f, color: c }))}
                        style={{ width: 22, height: 22, borderRadius: '50%', background: c, border: sessionForm.color === c ? '2px solid white' : '2px solid transparent', padding: 0 }} />
                    ))}
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
                <button className="btn btn-primary" onClick={addSession}>Add</button>
                <button className="btn btn-ghost" onClick={() => setShowAddSession(false)}>Cancel</button>
              </div>
            </div>
          )}

          <div style={{ overflowX: 'auto' }}>
            <div className="tt-grid">
              {DAYS.map((day, di) => {
                const daySessions = sessions.filter(s => s.day === di)
                return (
                  <div key={di} className="tt-day-col">
                    <div className="tt-day-header">{day}</div>
                    {daySessions.length === 0 && (
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', padding: '8px 0', textAlign: 'center' }}>—</div>
                    )}
                    {daySessions.map(s => (
                      <div key={s.id} className="tt-session" style={{ borderLeft: `3px solid ${s.color}`, background: `${s.color}18` }}>
                        <div style={{ fontWeight: 600, fontSize: '0.82rem' }}>{s.subject}</div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{s.start_time}–{s.end_time}</div>
                        <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
                          <button
                            className={`icon-btn${completedToday.has(s.id) ? '' : ''}`}
                            style={{ padding: '2px 4px', fontSize: '0.7rem', color: completedToday.has(s.id) ? '#22c55e' : 'var(--text-muted)' }}
                            onClick={() => markSessionDone(s.id)}
                            title={completedToday.has(s.id) ? 'Done (+25 pts)' : 'Mark done (+25 pts)'}
                          >
                            <Check size={11} />
                          </button>
                          <button className="icon-btn danger" style={{ padding: '2px 4px' }} onClick={() => deleteSession(s.id)}>
                            <Trash2 size={11} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              })}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
