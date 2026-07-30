import { useState, useEffect, useCallback } from 'react'
import { ChevronLeft, ChevronRight, Plus, X, CalendarDays } from 'lucide-react'
import { supabase } from '../../lib/supabase'

const DAYS_SHORT = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat']
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December']
const VIEWS = ['Week','Month','6-Month','Year']

function toDateStr(d) { return d.toISOString().slice(0, 10) }

export default function CalendarPage({ user }) {
  const [view, setView] = useState('Month')
  const [cursor, setCursor] = useState(new Date())
  const [events, setEvents] = useState([])
  const [loginDays, setLoginDays] = useState(new Set())
  const [pendingTodos, setPendingTodos] = useState(0)
  const [showAdd, setShowAdd] = useState(null)
  const [form, setForm] = useState({ title: '', type: 'event', subject: '' })
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    if (!user) return
    const [{ data: evs }, { data: logs }, { data: todos }] = await Promise.all([
      supabase.from('calendar_events').select('*').eq('user_id', user.id),
      supabase.from('points_log').select('created_at').eq('user_id', user.id),
      supabase.from('todos').select('done').eq('user_id', user.id),
    ])
    setEvents(evs || [])
    setLoginDays(new Set((logs || []).map(l => l.created_at.slice(0, 10))))
    setPendingTodos((todos || []).filter(t => !t.done).length)
    setLoading(false)
  }, [user])

  useEffect(() => { load() }, [load])

  async function addEvent() {
    if (!form.title.trim() || !showAdd) return
    await supabase.from('calendar_events').insert({
      user_id: user.id, date: showAdd, title: form.title, type: form.type, subject: form.subject
    })
    setShowAdd(null)
    setForm({ title: '', type: 'event', subject: '' })
    load()
  }

  async function deleteEvent(id) {
    await supabase.from('calendar_events').delete().eq('id', id)
    load()
  }

  function getEventsForDate(ds) { return events.filter(e => e.date === ds) }

  function renderMonthCells(year, month) {
    const first = new Date(year, month, 1)
    const last = new Date(year, month + 1, 0)
    const cells = Array(first.getDay()).fill(null)
    for (let d = 1; d <= last.getDate(); d++) cells.push(new Date(year, month, d))
    return cells
  }

  function nav(dir) {
    const d = new Date(cursor)
    if (view === 'Week') d.setDate(d.getDate() + dir * 7)
    else if (view === 'Month') d.setMonth(d.getMonth() + dir)
    else if (view === '6-Month') d.setMonth(d.getMonth() + dir * 6)
    else d.setFullYear(d.getFullYear() + dir)
    setCursor(d)
  }

  const todayStr = toDateStr(new Date())

  function navLabel() {
    if (view === 'Year') return cursor.getFullYear()
    if (view === '6-Month') {
      const m2 = (cursor.getMonth() + 5) % 12
      return `${MONTHS[cursor.getMonth()].slice(0,3)} – ${MONTHS[m2].slice(0,3)} ${cursor.getFullYear()}`
    }
    if (view === 'Week') {
      const ws = new Date(cursor); ws.setDate(ws.getDate() - ws.getDay())
      return `Week of ${ws.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
    }
    return `${MONTHS[cursor.getMonth()]} ${cursor.getFullYear()}`
  }

  if (loading) return <div className="dash-loading">Loading…</div>

  return (
    <div className="dash-page">
      <div className="dash-page-header">
        <h2 className="dash-page-title">Calendar</h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          {pendingTodos > 0 && (
            <span style={{ fontSize: '0.78rem', background: 'rgba(230,57,70,0.15)', color: 'var(--accent)', padding: '4px 10px', borderRadius: 12, fontWeight: 600 }}>
              {pendingTodos} pending task{pendingTodos !== 1 ? 's' : ''}
            </span>
          )}
          <div className="chip-group">
            {VIEWS.map(v => (
              <button key={v} className={`chip${view === v ? ' chip-active' : ''}`} onClick={() => setView(v)}>{v}</button>
            ))}
          </div>
        </div>
      </div>

      {/* Navigation */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
        <button className="icon-btn" onClick={() => nav(-1)}><ChevronLeft size={18} /></button>
        <span style={{ fontWeight: 600, minWidth: 180, textAlign: 'center', fontSize: '0.95rem' }}>{navLabel()}</span>
        <button className="icon-btn" onClick={() => nav(1)}><ChevronRight size={18} /></button>
        <button className="btn btn-ghost" style={{ padding: '6px 14px', fontSize: '0.82rem' }} onClick={() => setCursor(new Date())}>Today</button>
      </div>

      {/* Month / 6-Month / Year */}
      {(view === 'Month' || view === '6-Month' || view === 'Year') && (() => {
        const count = view === 'Month' ? 1 : view === '6-Month' ? 6 : 12
        const startM = view === 'Year' ? 0 : cursor.getMonth()
        const year = cursor.getFullYear()
        return (
          <div style={{ display: 'grid', gridTemplateColumns: view === 'Month' ? '1fr' : 'repeat(auto-fill, minmax(260px, 1fr))', gap: 20 }}>
            {Array.from({ length: count }, (_, mi) => {
              const m = (startM + mi) % 12
              const y = year + Math.floor((startM + mi) / 12)
              const cells = renderMonthCells(y, m)
              return (
                <div key={mi} className="cal-month-block">
                  {count > 1 && (
                    <div style={{ fontWeight: 600, marginBottom: 8, fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                      {MONTHS[m]} {y}
                    </div>
                  )}
                  <div className="cal-grid">
                    {DAYS_SHORT.map(d => <div key={d} className="cal-day-label">{d.slice(0,1)}</div>)}
                    {cells.map((date, ci) => {
                      if (!date) return <div key={ci} />
                      const ds = toDateStr(date)
                      const dayEvents = getEventsForDate(ds)
                      const isToday = ds === todayStr
                      const hasLogin = loginDays.has(ds)
                      const hasExam = dayEvents.some(e => e.type === 'exam')
                      return (
                        <div
                          key={ci}
                          className={`cal-cell${isToday ? ' cal-today' : ''}${hasExam ? ' cal-exam' : ''}`}
                          onClick={() => { setShowAdd(ds); setForm({ title: '', type: 'event', subject: '' }) }}
                        >
                          <span className="cal-date-num">{date.getDate()}</span>
                          {hasLogin && <div className="cal-login-dot" title="Active day" />}
                          {dayEvents.slice(0, 2).map(ev => (
                            <div key={ev.id} className={`cal-event-chip ${ev.type}`}
                              onClick={e => { e.stopPropagation(); deleteEvent(ev.id) }}
                              title={`${ev.title} (click to delete)`}>
                              {ev.title}
                            </div>
                          ))}
                          {dayEvents.length > 2 && (
                            <div style={{ fontSize: '0.58rem', color: 'var(--text-muted)' }}>+{dayEvents.length - 2}</div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        )
      })()}

      {/* Week view */}
      {view === 'Week' && (() => {
        const ws = new Date(cursor)
        ws.setDate(ws.getDate() - ws.getDay())
        const weekDays = Array.from({ length: 7 }, (_, i) => {
          const d = new Date(ws); d.setDate(d.getDate() + i); return d
        })
        return (
          <div className="cal-week-grid">
            {weekDays.map((date, i) => {
              const ds = toDateStr(date)
              const dayEvents = getEventsForDate(ds)
              const isToday = ds === todayStr
              return (
                <div key={i} className={`cal-week-col${isToday ? ' cal-today' : ''}`}>
                  <div className="cal-week-header">
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{DAYS_SHORT[i]}</div>
                    <div style={{ fontWeight: isToday ? 700 : 400, color: isToday ? 'var(--accent)' : 'var(--text)', fontSize: '0.95rem' }}>
                      {date.getDate()}
                    </div>
                  </div>
                  <div style={{ padding: '8px 6px' }}>
                    {dayEvents.map(ev => (
                      <div key={ev.id} className={`cal-event-chip ${ev.type}`} style={{ marginBottom: 4 }}
                        onClick={() => deleteEvent(ev.id)} title="Click to delete">
                        {ev.title}
                      </div>
                    ))}
                    <button className="icon-btn" style={{ width: '100%', justifyContent: 'center', marginTop: 4 }}
                      onClick={() => { setShowAdd(ds); setForm({ title: '', type: 'event', subject: '' }) }}>
                      <Plus size={14} />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )
      })()}

      {/* Add event modal */}
      {showAdd && (
        <div className="modal-overlay" onClick={() => setShowAdd(null)}>
          <div className="modal-card" onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
                <CalendarDays size={18} /> {showAdd}
              </h3>
              <button className="icon-btn" onClick={() => setShowAdd(null)}><X size={18} /></button>
            </div>
            <div className="form-group">
              <label>Title</label>
              <input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                placeholder="Event title" autoFocus onKeyDown={e => e.key === 'Enter' && addEvent()} />
            </div>
            <div className="form-group">
              <label>Type</label>
              <div className="chip-group">
                {['event','exam','reminder'].map(t => (
                  <button key={t} className={`chip${form.type === t ? ' chip-active' : ''}`}
                    onClick={() => setForm(f => ({ ...f, type: t }))}>
                    {t.charAt(0).toUpperCase() + t.slice(1)}
                  </button>
                ))}
              </div>
            </div>
            {form.type === 'exam' && (
              <div className="form-group">
                <label>Subject</label>
                <input value={form.subject} onChange={e => setForm(f => ({ ...f, subject: e.target.value }))} placeholder="Subject name" />
              </div>
            )}
            <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
              <button className="btn btn-primary" onClick={addEvent}>Add Event</button>
              <button className="btn btn-ghost" onClick={() => setShowAdd(null)}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
