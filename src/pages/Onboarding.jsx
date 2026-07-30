import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Mail } from 'lucide-react'
import { supabase } from '../lib/supabase'

function ChipSelect({ options, value, onChange }) {
  return (
    <div className="chip-group">
      {options.map(opt => (
        <button
          key={opt}
          type="button"
          className={`chip${value === opt ? ' chip-active' : ''}`}
          onClick={() => onChange(opt)}
        >
          {opt}
        </button>
      ))}
    </div>
  )
}

export default function Onboarding() {
  const [form, setForm] = useState({ name: '', age: '', profession: '', purpose: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const pending = params.get('pending') === 'true'

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session && !pending) navigate('/signup')
    })
  }, [navigate, pending])

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    if (!form.name.trim()) { setError('Please enter your name.'); return }
    if (!form.profession) { setError('Please select your profession.'); return }
    if (!form.purpose) { setError('Please select your purpose.'); return }

    setLoading(true)
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) { setError('Session expired. Please log in again.'); setLoading(false); return }

    const { error: err } = await supabase.from('profiles').upsert({
      id: session.user.id,
      name: form.name.trim(),
      age: form.age ? parseInt(form.age) : null,
      profession: form.profession,
      purpose: form.purpose,
      updated_at: new Date().toISOString(),
    })
    setLoading(false)
    if (err) { setError(err.message); return }
    navigate('/dashboard')
  }

  if (pending) {
    return (
      <div className="onboarding-page constellation-bg">
        <div className="onboarding-card" style={{ textAlign: 'center' }}>
          <Mail size={40} color="var(--accent)" style={{ margin: '0 auto 16px' }} />
          <h2>Check your email</h2>
          <p className="sub">We sent a confirmation link to your email. Click it to activate your account, then come back to complete setup.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="onboarding-page constellation-bg">
      <div className="onboarding-card">
        <div className="logo-badge" style={{ marginBottom: 20 }}>ME</div>
        <h2>Almost there!</h2>
        <p className="sub">Tell us a bit about yourself to personalize your experience.</p>

        {error && <div className="auth-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Full Name *</label>
            <input value={form.name} onChange={e => setForm(f => ({...f, name: e.target.value}))} required placeholder="Your name" />
          </div>
          <div className="form-group">
            <label>Age (optional)</label>
            <input type="number" min="10" max="100" value={form.age} onChange={e => setForm(f => ({...f, age: e.target.value}))} placeholder="e.g. 22" />
          </div>
          <div className="form-group">
            <label>Profession *</label>
            <ChipSelect
              options={['Student', 'Working Professional']}
              value={form.profession}
              onChange={v => setForm(f => ({...f, profession: v}))}
            />
          </div>
          <div className="form-group">
            <label>Purpose *</label>
            <ChipSelect
              options={['Productivity', 'Exploring', 'Other']}
              value={form.purpose}
              onChange={v => setForm(f => ({...f, purpose: v}))}
            />
          </div>
          <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: 16 }} disabled={loading}>
            {loading ? 'Saving…' : 'Get Started'}
          </button>
        </form>
      </div>
    </div>
  )
}
