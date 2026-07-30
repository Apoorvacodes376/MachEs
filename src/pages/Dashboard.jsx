import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  BarChart2, BookOpen, Calendar, Clock, Sun,
  Settings, LogOut, Menu, X, Layers
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import ThemeSwitcher from '../components/ThemeSwitcher'
import Progress from './dashboard/Progress'
import Subjects from './dashboard/Subjects'
import Timetable from './dashboard/Timetable'
import CalendarPage from './dashboard/CalendarPage'
import Pomodoro from './dashboard/Pomodoro'
import MyDay from './dashboard/MyDay'
import SettingsPage from './dashboard/SettingsPage'

const NAV_ITEMS = [
  { id: 'progress',  label: 'Progress',  Icon: BarChart2 },
  { id: 'subjects',  label: 'Subjects',  Icon: BookOpen },
  { id: 'timetable', label: 'Timetable', Icon: Layers },
  { id: 'calendar',  label: 'Calendar',  Icon: Calendar },
  { id: 'pomodoro',  label: 'Pomodoro',  Icon: Clock },
  { id: 'myday',     label: 'My Day',    Icon: Sun },
  { id: 'settings',  label: 'Settings',  Icon: Settings },
]

const PAGE_MAP = {
  progress: Progress,
  subjects: Subjects,
  timetable: Timetable,
  calendar: CalendarPage,
  pomodoro: Pomodoro,
  myday: MyDay,
  settings: SettingsPage,
}

export default function Dashboard() {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [page, setPage] = useState('progress')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) { navigate('/login'); return }
      setUser(data.session.user)
      const { data: p } = await supabase.from('profiles').select('*').eq('id', data.session.user.id).single()
      if (p) setProfile(p)
      else navigate('/onboarding')
    })
  }, [navigate])

  async function signOut() {
    await supabase.auth.signOut()
    navigate('/')
  }

  function navigate_page(id) {
    setPage(id)
    setSidebarOpen(false)
  }

  if (!user || !profile) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)' }}>
      <div className="strand-container" style={{ width: 80, height: 40 }}>
        <svg viewBox="0 0 120 60" overflow="visible">
          <path className="strand-path" d="M0,30 Q30,5 60,30 Q90,55 120,30" />
        </svg>
      </div>
    </div>
  )

  const PageComponent = PAGE_MAP[page] || Progress

  return (
    <div className="dash-shell">
      {/* Sidebar */}
      <aside className={`dash-sidebar${sidebarOpen ? ' open' : ''}`}>
        <div className="dash-sidebar-top">
          <div className="nav-logo" style={{ padding: '0 4px', marginBottom: 28 }}>
            <div className="logo-badge">ME</div>
            <span style={{ fontWeight: 700 }}>Mach Es</span>
          </div>
          <nav className="dash-nav">
            {NAV_ITEMS.map(({ id, label, Icon }) => (
              <button
                key={id}
                className={`dash-nav-item${page === id ? ' active' : ''}`}
                onClick={() => navigate_page(id)}
              >
                <Icon size={18} strokeWidth={1.8} />
                <span>{label}</span>
              </button>
            ))}
          </nav>
        </div>
        <div className="dash-sidebar-bottom">
          <div className="dash-user-info">
            <div className="dash-avatar">{profile.name?.[0]?.toUpperCase() || 'U'}</div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 600, fontSize: '0.88rem', lineHeight: 1.2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {profile.name}
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {user.email}
              </div>
            </div>
          </div>
          <button className="dash-logout-btn" onClick={signOut}>
            <LogOut size={15} strokeWidth={1.8} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Overlay */}
      {sidebarOpen && <div className="dash-overlay" onClick={() => setSidebarOpen(false)} />}

      {/* Main */}
      <div className="dash-main">
        <header className="dash-topbar">
          <button className="dash-menu-btn" onClick={() => setSidebarOpen(o => !o)} aria-label="Menu">
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <span style={{ fontWeight: 700, fontSize: '1rem' }}>
            {NAV_ITEMS.find(n => n.id === page)?.label}
          </span>
          <div style={{ width: 36 }} />
        </header>

        <div className="dash-content constellation-bg">
          <PageComponent user={user} profile={profile} />
        </div>
      </div>

      {/* Bottom tab bar (mobile — first 6 items) */}
      <nav className="dash-bottom-nav">
        {NAV_ITEMS.slice(0, 6).map(({ id, label, Icon }) => (
          <button
            key={id}
            className={`dash-tab${page === id ? ' active' : ''}`}
            onClick={() => setPage(id)}
          >
            <Icon size={20} strokeWidth={1.8} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      <ThemeSwitcher />
    </div>
  )
}
