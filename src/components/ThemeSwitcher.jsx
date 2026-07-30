import { Sun } from 'lucide-react'
import { useEffect, useState } from 'react'

export default function ThemeSwitcher() {
  const [theme, setTheme] = useState(() => localStorage.getItem('me-theme') || 'spiderman')

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme === 'white' ? 'white' : '')
    localStorage.setItem('me-theme', theme)
  }, [theme])

  const toggle = () => setTheme(t => t === 'white' ? 'spiderman' : 'white')

  return (
    <button className="theme-switcher" onClick={toggle} title="Toggle theme" aria-label="Toggle theme">
      {theme === 'white'
        ? <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>
        : <svg width="18" height="18" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><ellipse cx="11" cy="13" rx="3" ry="4"/><circle cx="11" cy="8" r="2"/><line x1="8" y1="11" x2="3" y2="9"/><line x1="8" y1="13" x2="2" y2="13"/><line x1="8" y1="15" x2="3" y2="17"/><line x1="14" y1="11" x2="19" y2="9"/><line x1="14" y1="13" x2="20" y2="13"/><line x1="14" y1="15" x2="19" y2="17"/></svg>
      }
    </button>
  )
}
