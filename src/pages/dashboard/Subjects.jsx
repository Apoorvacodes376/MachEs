import { useState, useEffect, useCallback } from 'react'
import { Plus, Trash2, ChevronUp, ChevronDown, Check, BookOpen } from 'lucide-react'
import { supabase } from '../../lib/supabase'

async function logPoints(userId, action, pts) {
  await supabase.from('points_log').insert({ user_id: userId, action, points: pts, created_at: new Date().toISOString() })
}

export default function Subjects({ user }) {
  const [subjects, setSubjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [newSubject, setNewSubject] = useState({ name: '', units: 1 })
  const [adding, setAdding] = useState(false)
  const [expandedSubject, setExpandedSubject] = useState(null)
  const [expandedUnit, setExpandedUnit] = useState(null)
  const [syllabusDraft, setSyllabusDraft] = useState({})
  const [attendancePct, setAttendancePct] = useState({})

  const load = useCallback(async () => {
    if (!user) return
    setLoading(true)
    const { data: subs } = await supabase
      .from('subjects').select('*, units(*, topics(*))').eq('user_id', user.id).order('position')
    setSubjects(subs || [])

    // Load running attendance % per subject
    const { data: attRows } = await supabase.from('attendance').select('subject_id, held, attended').eq('user_id', user.id)
    const pctMap = {}
    ;(attRows || []).forEach(r => {
      if (!pctMap[r.subject_id]) pctMap[r.subject_id] = { held: 0, attended: 0 }
      pctMap[r.subject_id].held += r.held
      pctMap[r.subject_id].attended += r.attended
    })
    const result = {}
    Object.entries(pctMap).forEach(([id, { held, attended }]) => {
      result[id] = held > 0 ? Math.round((attended / held) * 100) : null
    })
    setAttendancePct(result)
    setLoading(false)
  }, [user])

  useEffect(() => { load() }, [load])

  async function addSubject() {
    if (!newSubject.name.trim()) return
    const { data: sub } = await supabase.from('subjects').insert({
      user_id: user.id, name: newSubject.name.trim(), position: subjects.length
    }).select().single()
    if (sub) {
      const unitCount = Math.max(1, parseInt(newSubject.units) || 1)
      await supabase.from('units').insert(
        Array.from({ length: unitCount }, (_, i) => ({ subject_id: sub.id, name: `Unit ${i + 1}`, position: i }))
      )
    }
    setNewSubject({ name: '', units: 1 })
    setAdding(false)
    load()
  }

  async function deleteSubject(id) {
    await supabase.from('subjects').delete().eq('id', id)
    load()
  }

  async function parseSyllabus(unitId, text) {
    const lines = text.split('\n').map(l => l.trim()).filter(Boolean)
    await supabase.from('topics').delete().eq('unit_id', unitId)
    if (lines.length) {
      await supabase.from('topics').insert(lines.map((line, i) => ({ unit_id: unitId, text: line, done: false, position: i })))
    }
    setSyllabusDraft(d => ({ ...d, [unitId]: '' }))
    load()
  }

  async function toggleTopic(topic, unit, sub) {
    const done = !topic.done
    await supabase.from('topics').update({ done }).eq('id', topic.id)
    if (done) {
      await logPoints(user.id, 'topic', 5)
      // Check if all topics in unit are now done → unit done bonus
      const allTopics = unit.topics || []
      const othersDone = allTopics.filter(t => t.id !== topic.id && t.done).length
      if (othersDone === allTopics.length - 1) {
        await logPoints(user.id, 'unit_done', 15)
      }
    }
    load()
  }

  async function moveSubject(idx, dir) {
    const arr = [...subjects]
    const swap = idx + dir
    if (swap < 0 || swap >= arr.length) return
    ;[arr[idx], arr[swap]] = [arr[swap], arr[idx]]
    await Promise.all(arr.map((s, i) => supabase.from('subjects').update({ position: i }).eq('id', s.id)))
    load()
  }

  if (loading) return <div className="dash-loading">Loading…</div>

  return (
    <div className="dash-page">
      <div className="dash-page-header">
        <h2 className="dash-page-title">Subjects</h2>
        <button className="btn btn-primary" onClick={() => setAdding(a => !a)}>
          <Plus size={16} /> Add Subject
        </button>
      </div>

      {adding && (
        <div className="card" style={{ marginBottom: 16, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div className="form-group" style={{ flex: 2, minWidth: 160, marginBottom: 0 }}>
            <label>Subject Name</label>
            <input value={newSubject.name} onChange={e => setNewSubject(s => ({ ...s, name: e.target.value }))}
              placeholder="e.g. Mathematics" onKeyDown={e => e.key === 'Enter' && addSubject()} autoFocus />
          </div>
          <div className="form-group" style={{ flex: 1, minWidth: 80, marginBottom: 0 }}>
            <label>Units</label>
            <input type="number" min="1" max="20" value={newSubject.units}
              onChange={e => setNewSubject(s => ({ ...s, units: e.target.value }))} />
          </div>
          <button className="btn btn-primary" onClick={addSubject}>Add</button>
          <button className="btn btn-ghost" onClick={() => setAdding(false)}>Cancel</button>
        </div>
      )}

      {subjects.length === 0 && (
        <div className="empty-state">
          <BookOpen size={40} strokeWidth={1.2} color="var(--text-muted)" />
          <p>No subjects yet. Add your first subject to get started.</p>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {subjects.map((sub, idx) => {
          const allTopics = (sub.units || []).flatMap(u => u.topics || [])
          const doneTopics = allTopics.filter(t => t.done).length
          const pct = allTopics.length ? Math.round((doneTopics / allTopics.length) * 100) : 0
          const attPct = attendancePct[sub.id]
          const isExpanded = expandedSubject === sub.id

          return (
            <div key={sub.id} className="card">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <button className="icon-btn" onClick={() => moveSubject(idx, -1)} disabled={idx === 0}><ChevronUp size={14} /></button>
                  <button className="icon-btn" onClick={() => moveSubject(idx, 1)} disabled={idx === subjects.length - 1}><ChevronDown size={14} /></button>
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 600 }}>{sub.name}</span>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{sub.units?.length || 0} units</span>
                    <span style={{ fontSize: '0.75rem', color: pct >= 75 ? '#22c55e' : 'var(--accent)' }}>{pct}% done</span>
                    {attPct !== null && attPct !== undefined && (
                      <span className={`att-pct-badge ${attPct >= 75 ? 'good' : 'warn'}`}>
                        {attPct}% att.
                      </span>
                    )}
                  </div>
                  <div className="progress-bar" style={{ marginTop: 6 }}>
                    <div className="progress-fill" style={{ width: `${pct}%` }} />
                  </div>
                </div>
                <button className="icon-btn" onClick={() => setExpandedSubject(isExpanded ? null : sub.id)}>
                  {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>
                <button className="icon-btn danger" onClick={() => deleteSubject(sub.id)}><Trash2 size={15} /></button>
              </div>

              {isExpanded && (
                <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--border)' }}>
                  {(sub.units || []).map(unit => {
                    const unitDone = (unit.topics || []).filter(t => t.done).length
                    const unitPct = unit.topics?.length ? Math.round((unitDone / unit.topics.length) * 100) : 0
                    const isUnitExpanded = expandedUnit === unit.id

                    return (
                      <div key={unit.id} style={{ marginBottom: 12 }}>
                        <div
                          style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 0', cursor: 'pointer' }}
                          onClick={() => setExpandedUnit(isUnitExpanded ? null : unit.id)}
                        >
                          {isUnitExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                          <span style={{ fontWeight: 500, fontSize: '0.9rem' }}>{unit.name}</span>
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginLeft: 'auto' }}>
                            {unitDone}/{unit.topics?.length || 0} · {unitPct}%
                          </span>
                        </div>

                        {isUnitExpanded && (
                          <div style={{ paddingLeft: 20 }}>
                            {(!unit.topics || unit.topics.length === 0) && (
                              <div style={{ marginBottom: 10 }}>
                                <textarea
                                  rows={4}
                                  placeholder="Paste syllabus here (one topic per line)…"
                                  value={syllabusDraft[unit.id] || ''}
                                  onChange={e => setSyllabusDraft(d => ({ ...d, [unit.id]: e.target.value }))}
                                  style={{ fontSize: '0.85rem' }}
                                />
                                <button
                                  className="btn btn-primary"
                                  style={{ marginTop: 6, padding: '7px 16px', fontSize: '0.85rem' }}
                                  onClick={() => parseSyllabus(unit.id, syllabusDraft[unit.id] || '')}
                                >
                                  Parse Topics
                                </button>
                              </div>
                            )}
                            {(unit.topics || []).map(topic => (
                              <div key={topic.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '5px 0', borderBottom: '1px solid var(--border)' }}>
                                <button
                                  className={`topic-check${topic.done ? ' done' : ''}`}
                                  onClick={() => toggleTopic(topic, unit, sub)}
                                >
                                  {topic.done && <Check size={11} />}
                                </button>
                                <span style={{ fontSize: '0.88rem', textDecoration: topic.done ? 'line-through' : 'none', color: topic.done ? 'var(--text-muted)' : 'var(--text)' }}>
                                  {topic.text}
                                </span>
                              </div>
                            ))}
                            {unit.topics?.length > 0 && (
                              <button
                                className="btn btn-ghost"
                                style={{ marginTop: 8, padding: '5px 12px', fontSize: '0.8rem' }}
                                onClick={() => parseSyllabus(unit.id, '')}
                              >
                                Clear topics
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
