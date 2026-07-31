import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Menu, X } from 'lucide-react'

const links = [
  { to: '/#about', label: 'About' },
  { to: '/#contact', label: 'Contact' },
  { to: '/login', label: 'Login', style: 'ghost' },
  { to: '/signup', label: 'Sign Up', style: 'cta' },
]

export default function Navbar() {
  const [open, setOpen] = useState(false)
  const location = useLocation()
  const close = () => setOpen(false)

  return (
    <>
      <nav className="navbar">
        <div className="container">
          {/* <Link to="/" className="nav-logo" onClick={close}> */}
          <Link
              to="/"
              className="nav-logo"
              onClick={() => {
                close();

                if (window.location.pathname === "/") {
                  window.scrollTo({
                    top: 0,
                    behavior: "smooth",
                  });
                }
              }}
            >
            <div className="logo-badge">ME</div>
            <span>Mach Es</span>
          </Link>

          <ul className="nav-links">
            {links.map(l => (
              <li key={l.to}>
                {l.style === 'cta'
                  ? <Link to={l.to} className="btn btn-primary nav-cta">{l.label}</Link>
                  : l.style === 'ghost'
                  ? <Link to={l.to} className="nav-link-ghost">{l.label}</Link>
                  // : <Link to={l.to} className={location.pathname === l.to ? 'active' : ''}>{l.label}</Link>
                  : l.to.startsWith('/#')
                  ? (
                      <a href={l.to.substring(1)}>
                        {l.label}
                      </a>
                    )
                  : (
                      <Link to={l.to} className={location.pathname === l.to ? 'active' : ''}>
                        {l.label}
                      </Link>
                    )
                }
              </li>
            ))}
          </ul>

          <button className={`hamburger${open ? ' open' : ''}`} onClick={() => setOpen(o => !o)} aria-label="Menu">
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </nav>

      <div className={`mobile-menu${open ? ' open' : ''}`}>
        {links.map(l => (
          <Link key={l.to} to={l.to} onClick={close} className={l.style === 'cta' ? 'mobile-cta' : ''}>{l.label}</Link>
        ))}
      </div>
    </>
  )
}
