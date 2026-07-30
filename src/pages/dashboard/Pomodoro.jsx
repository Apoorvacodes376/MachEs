import { useState, useEffect, useRef, useCallback } from 'react'
import { Play, Pause, RotateCcw, Maximize2, X, Clock } from 'lucide-react'
import { supabase } from '../../lib/supabase'

const PRESETS = [
  { label: '25 min', seconds: 25 * 60 },
  { label: '50 min', seconds: 50 * 60 },
  { label: '90 min', seconds: 90 * 60 },
]

/* ── Single flip tile ── */
function FlipDigit({ digit }) {
  const [displayed, setDisplayed] = useState(String(digit))
  const [flipping, setFlipping] = useState(false)
  const [nextDigit, setNextDigit] = useState(String(digit))
  const prevRef = useRef(String(digit))
  const timerRef = useRef(null)

  useEffect(() => {
    const d = String(digit)
    if (d === prevRef.current) return
    prevRef.current = d
    setNextDigit(d)
    setFlipping(true)
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => {
      setDisplayed(d)
      setFlipping(false)
    }, 300)
    return () => clearTimeout(timerRef.current)
  }, [digit])

  return (
    <div className="flip-tile">
      <div className="flip-half flip-top">
        <span>{displayed}</span>
      </div>
      <div className="flip-half flip-bottom">
        <span>{displayed}</span>
      </div>
      {flipping && (
        <div className="flip-half flip-top flip-anim">
          <span>{nextDigit}</span>
        </div>
      )}
      {flipping && (
        <div className="flip-half flip-bottom flip-anim-bottom">
          <span>{nextDigit}</span>
        </div>
      )}
      <div className="flip-seam" />
    </div>
  )
}

function FlipClock({ seconds }) {
  const mins = Math.max(0, Math.floor(seconds / 60))
  const secs = Math.max(0, seconds % 60)
  // 8 individual digit tiles: M1 M2 M3 : S1 S2 S3 (tens/ones/tenths)
  // For a countdown we show: MM:SS split into 4 digit tiles
  // Layout: [m-tens] [m-ones] [:] [s-tens] [s-ones]
  const digits = [
    Math.floor(mins / 10) % 10,
    mins % 10,
    Math.floor(secs / 10) % 10,
    secs % 10,
  ]
  return (
    <div className="flip-clock">
      <FlipDigit digit={digits[0]} />
      <FlipDigit digit={digits[1]} />
      <div className="flip-colon">:</div>
      <FlipDigit digit={digits[2]} />
      <FlipDigit digit={digits[3]} />
    </div>
  )
}

export default function Pomodoro({ user }) {
  const [presetIdx, setPresetIdx] = useState(0)
  const [customMins, setCustomMins] = useState('')
  const [useCustom, setUseCustom] = useState(false)
  const [showCustomModal, setShowCustomModal] = useState(false)
  const [customInput, setCustomInput] = useState('')
  const [totalSecs, setTotalSecs] = useState(PRESETS[0].seconds)
  const [remaining, setRemaining] = useState(PRESETS[0].seconds)
  const [running, setRunning] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [sessions, setSessions] = useState([])
  const intervalRef = useRef(null)
  const fsRef = useRef(null)
  const completedRef = useRef(false)

  const loadSessions = useCallback(async () => {
    if (!user) return
    const { data } = await supabase
      .from('pomodoro_sessions').select('*').eq('user_id', user.id)
      .order('completed_at', { ascending: false }).limit(10)
    setSessions(data || [])
  }, [user])

  useEffect(() => { loadSessions() }, [loadSessions])

  useEffect(() => {
    if (running) {
      completedRef.current = false
      intervalRef.current = setInterval(() => {
        setRemaining(r => {
          if (r <= 1) {
            clearInterval(intervalRef.current)
            setRunning(false)
            if (!completedRef.current) {
              completedRef.current = true
              handleComplete()
            }
            return 0
          }
          return r - 1
        })
      }, 1000)
    } else {
      clearInterval(intervalRef.current)
    }
    return () => clearInterval(intervalRef.current)
  }, [running]) // eslint-disable-line

  async function handleComplete() {
    await supabase.from('pomodoro_sessions').insert({
      user_id: user.id, duration_mins: Math.round(totalSecs / 60), completed_at: new Date().toISOString()
    })
    await supabase.from('points_log').insert({
      user_id: user.id, action: 'pomodoro', points: 10, created_at: new Date().toISOString()
    })
    loadSessions()
  }

  function applyPreset(idx) {
    setPresetIdx(idx); setUseCustom(false)
    const s = PRESETS[idx].seconds
    setTotalSecs(s); setRemaining(s); setRunning(false)
  }

  function applyCustom() {
    const s = Math.max(1, parseInt(customMins) || 1) * 60
    setUseCustom(true); setTotalSecs(s); setRemaining(s); setRunning(false)
  }

  function openCustomModal() {
    setCustomInput(customMins || '')
    setShowCustomModal(true)
  }

  function confirmCustom() {
    const mins = parseInt(customInput)
    if (!mins || mins < 1) return
    setCustomMins(String(mins))
    const s = mins * 60
    setUseCustom(true); setTotalSecs(s); setRemaining(s); setRunning(false)
    setShowCustomModal(false)
  }

  function reset() { setRemaining(totalSecs); setRunning(false) }

  function enterFullscreen() {
    const el = fsRef.current
    if (!el) return
    if (el.requestFullscreen) el.requestFullscreen().catch(() => {})
    else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen()
    setFullscreen(true)
  }

  function exitFullscreen() {
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      if (document.exitFullscreen) document.exitFullscreen().catch(() => {})
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen()
    }
    setFullscreen(false)
  }

  useEffect(() => {
    function onFSChange() {
      if (!document.fullscreenElement && !document.webkitFullscreenElement) setFullscreen(false)
    }
    document.addEventListener('fullscreenchange', onFSChange)
    document.addEventListener('webkitfullscreenchange', onFSChange)
    return () => {
      document.removeEventListener('fullscreenchange', onFSChange)
      document.removeEventListener('webkitfullscreenchange', onFSChange)
    }
  }, [])

  const pct = totalSecs > 0 ? ((totalSecs - remaining) / totalSecs) * 100 : 0

  return (
    <div className="dash-page">
      <h2 className="dash-page-title">Pomodoro</h2>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 24, alignItems: 'center' }}>
        {PRESETS.map((p, i) => (
          <button key={i} className={`chip${!useCustom && presetIdx === i ? ' chip-active' : ''}`} onClick={() => { applyPreset(i) }}>
            {p.label}
          </button>
        ))}
        <button className={`chip${useCustom ? ' chip-active' : ''}`} onClick={openCustomModal}>
          {useCustom && customMins ? `${customMins} min` : 'Custom'}
        </button>
      </div>

      {showCustomModal && (
        <div className="modal-overlay" onClick={() => setShowCustomModal(false)}>
          <div className="modal-card" onClick={e => e.stopPropagation()} style={{ maxWidth: 320 }}>
            <h3 style={{ fontWeight: 700, fontSize: '1rem', marginBottom: 16 }}>Set Custom Time</h3>
            <div className="form-group">
              <label>Duration (minutes)</label>
              <input
                type="number" min="1" max="240"
                value={customInput}
                onChange={e => setCustomInput(e.target.value)}
                placeholder="e.g. 45"
                autoFocus
                onKeyDown={e => e.key === 'Enter' && confirmCustom()}
              />
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
              <button className="btn btn-primary" style={{ flex: 1 }} onClick={confirmCustom} disabled={!customInput || parseInt(customInput) < 1}>
                Save
              </button>
              <button className="btn btn-ghost" onClick={() => setShowCustomModal(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* Timer area — also serves as fullscreen target */}
      <div className={`pomo-timer-area${fullscreen ? ' pomo-fullscreen' : ''}`} ref={fsRef}>
        {/* Always-visible exit button in fullscreen */}
        {fullscreen && (
          <button className="pomo-exit-fs" onClick={exitFullscreen}>
            <X size={16} /> Exit
          </button>
        )}

        <FlipClock seconds={remaining} />

        {/* Progress bar */}
        <svg viewBox="0 0 100 4" style={{ width: '100%', maxWidth: 320, display: 'block' }}>
          <rect x="0" y="0" width="100" height="4" rx="2" fill="var(--border)" />
          <rect x="0" y="0" width={pct} height="4" rx="2" fill="var(--accent)" />
        </svg>

        <div className="pomo-controls">
          <button className="icon-btn" onClick={reset} title="Reset"><RotateCcw size={20} /></button>
          <button className="btn btn-primary pomo-play-btn" onClick={() => setRunning(r => !r)}>
            {running ? <Pause size={22} /> : <Play size={22} />}
            {running ? 'Pause' : 'Start'}
          </button>
          {!fullscreen && (
            <button className="icon-btn" onClick={enterFullscreen} title="Fullscreen"><Maximize2 size={20} /></button>
          )}
        </div>
      </div>

      {sessions.length > 0 && (
        <div style={{ marginTop: 32 }}>
          <h3 style={{ fontWeight: 600, marginBottom: 12, fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Clock size={16} /> Recent Sessions
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {sessions.map(s => (
              <div key={s.id} className="card" style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 16px', fontSize: '0.88rem' }}>
                <span>{s.duration_mins} min session</span>
                <span style={{ color: 'var(--text-muted)' }}>{new Date(s.completed_at).toLocaleDateString()}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
