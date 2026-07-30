import { useState, useEffect, useCallback } from 'react'
import { Plus, Trash2, Check, BookOpen, ClipboardList, Activity, ListTodo } from 'lucide-react'
import { supabase } from '../../lib/supabase'

function toDateStr(d) { return d.toISOString().slice(0, 10) }
function today() { return toDateStr(new Date()) }
function weekKey() {
  const d = new Date()
  const sun = new Date(d)
  sun.setDate(d.getDate() - d.getDay())
  return toDateStr(sun)
}

async function logPoints(userId, action, pts) {
  await supabase.from('points_log').insert({ user_id: userId, action, points: pts, created_at: new Date().toISOString() })
}

/* ── Daily Log ── */
function DailyLog({ user }) {
  const [text, setText] = useState('')
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    supabase.from('daily_logs').select('content').eq('user_id', user.id).eq('date', today()).single()
      .then(({ data }) => { if (data) setText(data.content || '') })
  }, [user])

  async function save() {
    await supabase.from('daily_logs').upsert({
      user_id: user.id, date: today(), content: text, updated_at: new Date().toISOString()
    }, { onConflict: 'user_id,date' })
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  return (
    <div className="card" style={{ marginBottom: 20 }}>
      <h3 style={{ fontWeight: 600, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
        <BookOpen size={16} /> Daily Log
      </h3>
      <textarea rows={5} value={text} onChange={e => setText(e.target.value)} placeholder="Write anything about your day…" />
      <button className="btn btn-primary" style={{ marginTop: 10 }} onClick={save}>
        {saved ? <><Check size={15} /> Saved!</> : 'Save Log'}
      </button>
    </div>
  )
}

/* ── Habits ── */
function Habits({ user }) {
  const [habits, setHabits] = useState([])
  const [checks, setChecks] = useState({})
  const [newHabit, setNewHabit] = useState('')

  const load = useCallback(async () => {
    const [{ data: hs }, { data: cs }] = await Promise.all([
      supabase.from('habits').select('*').eq('user_id', user.id).order('created_at'),
      supabase.from('habit_checks').select('*').eq('user_id', user.id).eq('date', today()),
    ])
    setHabits(hs || [])
    const map = {}
    ;(cs || []).forEach(c => { map[c.habit_id] = true })
    setChecks(map)
  }, [user])

  useEffect(() => { load() }, [load])

  async function addHabit() {
    if (!newHabit.trim()) return
    await supabase.from('habits').insert({ user_id: user.id, name: newHabit.trim() })
    setNewHabit('')
    load()
  }

  async function toggleHabit(habitId) {
    if (checks[habitId]) {
      await supabase.from('habit_checks').delete().eq('user_id', user.id).eq('habit_id', habitId).eq('date', today())
    } else {
      await supabase.from('habit_checks').insert({ user_id: user.id, habit_id: habitId, date: today() })
      await logPoints(user.id, 'habit', 5)
    }
    load()
  }

  async function deleteHabit(id) {
    await supabase.from('habits').delete().eq('id', id)
    load()
  }

  return (
    <div className="card" style={{ marginBottom: 20 }}>
      <h3 style={{ fontWeight: 600, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
        <Activity size={16} /> Habits
      </h3>
      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <input value={newHabit} onChange={e => setNewHabit(e.target.value)} placeholder="New habit…"
          onKeyDown={e => e.key === 'Enter' && addHabit()} style={{ flex: 1 }} />
        <button className="btn btn-primary" style={{ padding: '8px 14px' }} onClick={addHabit}><Plus size={16} /></button>
      </div>
      {habits.length === 0 && <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>No habits yet.</p>}
      {habits.map(h => (
        <div key={h.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
          <button className={`topic-check${checks[h.id] ? ' done' : ''}`} onClick={() => toggleHabit(h.id)}>
            {checks[h.id] && <Check size={11} />}
          </button>
          <span style={{ flex: 1, fontSize: '0.9rem', textDecoration: checks[h.id] ? 'line-through' : 'none', color: checks[h.id] ? 'var(--text-muted)' : 'var(--text)' }}>
            {h.name}
          </span>
          <button className="icon-btn danger" onClick={() => deleteHabit(h.id)}><Trash2 size={14} /></button>
        </div>
      ))}
    </div>
  )
}

/* ── Attendance ── */
function Attendance({ user }) {
  const [subjects, setSubjects] = useState([])
  const [weekRecords, setWeekRecords] = useState([])
  const [allRecords, setAllRecords] = useState([])
  const [threshold, setThreshold] = useState(75)
  const [form, setForm] = useState({})
  const [saving, setSaving] = useState({})

  const load = useCallback(async () => {
    const [{ data: subs }, { data: weekRecs }, { data: allRecs }, { data: prof }] = await Promise.all([
      supabase.from('subjects').select('id, name').eq('user_id', user.id).order('position'),
      supabase.from('attendance').select('*').eq('user_id', user.id).eq('week_start', weekKey()),
      supabase.from('attendance').select('subject_id, held, attended').eq('user_id', user.id),
      supabase.from('profiles').select('attendance_threshold').eq('id', user.id).single(),
    ])
    setSubjects(subs || [])
    setWeekRecords(weekRecs || [])
    setAllRecords(allRecs || [])
    if (prof?.attendance_threshold) setThreshold(prof.attendance_threshold)
  }, [user])

  useEffect(() => { load() }, [load])

  function getWeekRecord(subId) { return weekRecords.find(r => r.subject_id === subId) }

  function getRunningPct(subId) {
    const rows = allRecords.filter(r => r.subject_id === subId)
    if (!rows.length) return null
    const totalHeld = rows.reduce((a, r) => a + (r.held || 0), 0)
    const totalAtt = rows.reduce((a, r) => a + (r.attended || 0), 0)
    return totalHeld > 0 ? Math.round((totalAtt / totalHeld) * 100) : null
  }

  async function saveRecord(subId) {
    const f = form[subId] || {}
    const existing = getWeekRecord(subId)
    const held = parseInt(f.held ?? existing?.held ?? 0) || 0
    const attended = parseInt(f.attended ?? existing?.attended ?? 0) || 0
    setSaving(s => ({ ...s, [subId]: true }))
    if (existing) {
      await supabase.from('attendance').update({ held, attended }).eq('id', existing.id)
    } else {
      await supabase.from('attendance').insert({ user_id: user.id, subject_id: subId, week_start: weekKey(), held, attended })
    }
    await logPoints(user.id, 'attendance', 5)
    setSaving(s => ({ ...s, [subId]: false }))
    load()
  }

  async function saveThreshold() {
    await supabase.from('profiles').update({ attendance_threshold: threshold }).eq('id', user.id)
  }

  return (
    <div className="card" style={{ marginBottom: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 8 }}>
        <h3 style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8 }}>
          <ClipboardList size={16} /> Attendance
        </h3>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.85rem' }}>
          <span style={{ color: 'var(--text-muted)' }}>Threshold:</span>
          <input type="number" min="0" max="100" value={threshold}
            onChange={e => setThreshold(parseInt(e.target.value) || 75)}
            onBlur={saveThreshold}
            style={{ width: 60, padding: '4px 8px', fontSize: '0.85rem' }} />
          <span style={{ color: 'var(--text-muted)' }}>%</span>
        </div>
      </div>

      {subjects.length === 0 && <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>Add subjects first.</p>}

      {subjects.map(sub => {
        const rec = getWeekRecord(sub.id)
        const f = form[sub.id] || {}
        const heldVal = f.held !== undefined ? f.held : (rec?.held ?? '')
        const attVal = f.attended !== undefined ? f.attended : (rec?.attended ?? '')
        const runPct = getRunningPct(sub.id)
        const warn = runPct !== null && runPct < threshold

        // Recovery formula: classes needed = ceil((threshold% * totalHeld - totalAttended) / (1 - threshold%))
        let recovery = null
        if (warn) {
          const rows = allRecords.filter(r => r.subject_id === sub.id)
          const totalHeld = rows.reduce((a, r) => a + (r.held || 0), 0)
          const totalAtt = rows.reduce((a, r) => a + (r.attended || 0), 0)
          const t = threshold / 100
          if (t < 1) recovery = Math.ceil((t * totalHeld - totalAtt) / (1 - t))
        }

        return (
          <div key={sub.id} style={{ padding: '12px 0', borderBottom: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span style={{ fontWeight: 500, minWidth: 120, fontSize: '0.9rem' }}>{sub.name}</span>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <input type="number" min="0" placeholder="Held" value={heldVal}
                  onChange={e => setForm(fm => ({ ...fm, [sub.id]: { ...(fm[sub.id] || {}), held: e.target.value } }))}
                  style={{ width: 70, padding: '5px 8px', fontSize: '0.82rem' }} />
                <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>/</span>
                <input type="number" min="0" placeholder="Attended" value={attVal}
                  onChange={e => setForm(fm => ({ ...fm, [sub.id]: { ...(fm[sub.id] || {}), attended: e.target.value } }))}
                  style={{ width: 80, padding: '5px 8px', fontSize: '0.82rem' }} />
              </div>
              <button className="btn btn-primary" style={{ padding: '5px 12px', fontSize: '0.82rem' }}
                onClick={() => saveRecord(sub.id)} disabled={saving[sub.id]}>
                {saving[sub.id] ? '…' : 'Save'}
              </button>
              {runPct !== null && (
                <span className={`att-pct-badge ${runPct >= threshold ? 'good' : 'warn'}`}>
                  {runPct}% overall
                </span>
              )}
            </div>
            {warn && recovery !== null && recovery > 0 && (
              <div style={{ fontSize: '0.78rem', color: 'var(--accent)', marginTop: 6, paddingLeft: 2 }}>
                Below {threshold}% — attend next {recovery} class{recovery !== 1 ? 'es' : ''} consecutively to recover.
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

/* ── To-Do ── */
function TodoList({ user }) {
  const [todos, setTodos] = useState([])
  const [newTodo, setNewTodo] = useState('')

  const load = useCallback(async () => {
    const { data } = await supabase.from('todos').select('*').eq('user_id', user.id).order('created_at', { ascending: false })
    setTodos(data || [])
  }, [user])

  useEffect(() => { load() }, [load])

  async function addTodo() {
    if (!newTodo.trim()) return
    await supabase.from('todos').insert({ user_id: user.id, text: newTodo.trim(), done: false })
    setNewTodo('')
    load()
  }

  async function toggleTodo(t) {
    await supabase.from('todos').update({ done: !t.done }).eq('id', t.id)
    if (!t.done) await logPoints(user.id, 'todo', 5)
    load()
  }

  async function deleteTodo(id) {
    await supabase.from('todos').delete().eq('id', id)
    load()
  }

  return (
    <div className="card">
      <h3 style={{ fontWeight: 600, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
        <ListTodo size={16} /> To-Do
      </h3>
      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <input value={newTodo} onChange={e => setNewTodo(e.target.value)} placeholder="Add a task…"
          onKeyDown={e => e.key === 'Enter' && addTodo()} style={{ flex: 1 }} />
        <button className="btn btn-primary" style={{ padding: '8px 14px' }} onClick={addTodo}><Plus size={16} /></button>
      </div>
      {todos.length === 0 && <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>No tasks yet.</p>}
      {todos.map(t => (
        <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 0', borderBottom: '1px solid var(--border)' }}>
          <button className={`topic-check${t.done ? ' done' : ''}`} onClick={() => toggleTodo(t)}>
            {t.done && <Check size={11} />}
          </button>
          <span style={{ flex: 1, fontSize: '0.9rem', textDecoration: t.done ? 'line-through' : 'none', color: t.done ? 'var(--text-muted)' : 'var(--text)' }}>
            {t.text}
          </span>
          <button className="icon-btn danger" onClick={() => deleteTodo(t.id)}><Trash2 size={14} /></button>
        </div>
      ))}
    </div>
  )
}

export default function MyDay({ user }) {
  return (
    <div className="dash-page">
      <h2 className="dash-page-title">My Day</h2>
      <DailyLog user={user} />
      <Habits user={user} />
      <Attendance user={user} />
      <TodoList user={user} />
    </div>
  )
}
