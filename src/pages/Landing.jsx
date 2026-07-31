import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Target, Flame, BarChart2, Trophy, CheckCircle, XCircle } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { FaGithub, FaLinkedin } from "react-icons/fa";

const levels = [0,0,1,0,2,1,3,2,4,1,0,2,1,3,2,4,1,0,2,3,1,2,0,1,3,4,2,1,0,3,2,1,4,0,1,2,0,1,2,3,4,1,2,0,1,3,2,4,1,0,2,1,3,2,4,1,0,2,3,1,2,0,1,3,4,2,1,0,3,2,1,4]
const levelClass = ['','l1','l2','l3','l4']

function useReveal() {
  const ref = useRef(null)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const el = ref.current; if (!el) return
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setVisible(true); obs.disconnect() } }, { threshold: 0.15 })
    obs.observe(el); return () => obs.disconnect()
  }, [])
  return [ref, visible]
}

const stepIcons = [Target, Flame, BarChart2, Trophy]
const steps = [
  { title: 'Set Your Goals', desc: 'Define what you want to achieve — daily tasks, study targets, or long-term projects.' },
  { title: 'Build Streaks', desc: 'Check in daily to maintain your streak. Consistency is the key to mastery.' },
  { title: 'Track Progress', desc: 'Visualize your journey with heatmaps, charts, and weekly summaries.' },
  { title: 'Celebrate Wins', desc: 'Earn badges and milestones as you hit your targets and grow.' },
]

function StepCard({ Icon, title, desc, delay }) {
  const [ref, visible] = useReveal()
  return (
    <div ref={ref} className={`step-card${visible ? ' revealed' : ''}`} style={{ transitionDelay: visible ? `${delay}ms` : '0ms' }}>
      <div className="step-icon"><Icon size={28} strokeWidth={1.5} color="var(--accent)" /></div>
      <h3>{title}</h3>
      <p>{desc}</p>
    </div>
  )
}

function ContactForm() {
  const [form, setForm] = useState({ name: '', email: '', message: '' })
  const [status, setStatus] = useState(null)
  const [errMsg, setErrMsg] = useState('')
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }))

  async function submit(e) {
    e.preventDefault(); setStatus('loading'); setErrMsg('')
    const { error: dbErr } = await supabase.from('contact_messages').insert({ name: form.name, email: form.email, message: form.message })
    if (dbErr) { setStatus('error'); setErrMsg(dbErr.message); return }
    const { error: fnErr } = await supabase.functions.invoke('send-contact-email', { body: { name: form.name, email: form.email, message: form.message } })
    if (fnErr) { setStatus('error'); setErrMsg('Message saved but email failed: ' + fnErr.message); return }
    setStatus('success'); setForm({ name: '', email: '', message: '' })
  }

  return (
    <form className="contact-form" onSubmit={submit}>
      <h3 style={{ marginBottom: 24, fontSize: '1.2rem', fontWeight: 700 }}>Send a Message</h3>
      {status === 'success' && <div className="form-msg success"><CheckCircle size={16} style={{display:'inline',marginRight:6}}/>Message sent! We'll get back to you soon.</div>}
      {status === 'error' && <div className="form-msg error"><XCircle size={16} style={{display:'inline',marginRight:6}}/>{errMsg || 'Something went wrong.'}</div>}
      <div className="form-group"><label>Name</label><input value={form.name} onChange={set('name')} required placeholder="Your name" /></div>
      <div className="form-group"><label>Email</label><input type="email" value={form.email} onChange={set('email')} required placeholder="you@example.com" /></div>
      <div className="form-group"><label>Message</label><textarea rows={4} value={form.message} onChange={set('message')} required placeholder="What's on your mind?" /></div>
      <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={status === 'loading'}>
        {status === 'loading' ? 'Sending…' : 'Send Message'}
      </button>
    </form>
  )
}

export default function Landing() {
  return (
    <>
      <section className="hero constellation-bg">
        <div className="container">
          <div className="hero-text">
            <h1>Study smarter.<br /><span>Track every streak.</span></h1>
            <p>Mach Es is your personal productivity companion — set goals, build habits, and watch your progress grow day by day.</p>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <Link to="/signup" className="btn btn-primary" >Get Started</Link>
              <a href="#how-it-works" className="btn btn-outline">See How It Works</a>
            </div>
          </div>
          <div className="hero-visual">
            <div>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 8, textAlign: 'center' }}>Your activity this year</p>
              <div className="heatmap-grid">
                {levels.map((l, i) => <div key={i} className={`heatmap-cell ${levelClass[l]}`} />)}
              </div>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 8, justifyContent: 'flex-end' }}>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Less</span>
                {[0,1,2,3,4].map(l => <div key={l} className={`heatmap-cell ${levelClass[l]}`} style={{ width: 12, height: 12 }} />)}
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>More</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="how-it-works" id="how-it-works">
        <div className="container">
          <h2 className="section-title">How It Works</h2>
          <p className="section-subtitle">Four simple steps to transform your productivity</p>
          <div className="steps-grid">
            {steps.map((s, i) => <StepCard key={s.title} Icon={stepIcons[i]} title={s.title} desc={s.desc} delay={i * 100} />)}
          </div>
        </div>
      </section>

      <section className="about-section" id="about">
        <div className="container">
          <div className="about-content">
            <div className="about-text">
              <h2 style={{ fontSize: 'clamp(1.5rem,3vw,2rem)', fontWeight: 700, marginBottom: 16 }}>
                Built for <span style={{ color: 'var(--accent)' }}>focused minds</span>
              </h2>
              <p>Mach Es (German: "Do it") was born from the frustration of scattered notes, forgotten goals, and broken streaks. We believe productivity should feel empowering, not overwhelming.</p>
              <p>Whether you're a student grinding through exams or a professional leveling up your skills — Mach Es adapts to your rhythm.</p>
              <Link to="/signup" className="btn btn-primary" style={{ marginTop: 8 }}>Start for Free</Link>
            </div>
            <div className="about-stats">
              {[{num:'10K+',label:'Active Users'},{num:'500K+',label:'Tasks Completed'},{num:'98%',label:'Streak Rate'},{num:'4.9★',label:'User Rating'}].map(s => (
                <div key={s.label} className="stat-card">
                  <div className="stat-num">{s.num}</div>
                  <div className="stat-label">{s.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="contact-section" id="contact">
        <div className="container">
          <h2 className="section-title">Get In Touch</h2>
          <p className="section-subtitle">Have a question or feedback? We'd love to hear from you.</p>
          <ContactForm />
        </div>
      </section>

      <footer className="footer">
        <div className="container">
          {/* <div className="footer-socials">
          <p>Connect with the dev: <span/>
          {/* <a href="mailto:contact@maches.com" className="btn btn-secondary"></a> */}
          {/* <a
            href="https://github.com/Apoorvacodes376"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub"
          >
            <FaGithub />
          </a>
          <a
            href="https://www.linkedin.com/in/gvl-apoorva-3061ba328/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="LinkedIn"
          >
            <FaLinkedin />
          </a>
                  </p>
        </div> */} 
        <div className="footer-connect">
          <span>Connect with the dev </span>

          <a
            href="https://github.com/Apoorvacodes376"
            target="_blank"
            rel="noopener noreferrer"
          >
            <FaGithub />
          </a>

          <a
            href="https://www.linkedin.com/in/gvl-apoorva-3061ba328/"
            target="_blank"
            rel="noopener noreferrer"
          >
            <FaLinkedin />
          </a>
        </div>
        <br/>
        <p>© {new Date().getFullYear()} Mach Es. Built with passion :)</p>
        </div>
      </footer>
    </>
  )
}
