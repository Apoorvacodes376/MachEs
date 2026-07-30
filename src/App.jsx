import { useEffect, useState } from 'react'
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom'
import Navbar from './components/Navbar'
import CustomCursor from './components/CustomCursor'
import ThemeSwitcher from './components/ThemeSwitcher'
import LoadingStrand from './components/LoadingStrand'
import Landing from './pages/Landing'
import Login from './pages/Login'
import Signup from './pages/Signup'
import Onboarding from './pages/Onboarding'
import Dashboard from './pages/Dashboard'
import './styles/global.css'

// Apply saved theme on load
const savedTheme = localStorage.getItem('me-theme') || 'spiderman'
document.documentElement.setAttribute('data-theme', savedTheme === 'white' ? 'white' : '')

function AppInner() {
  const location = useLocation()
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const start = Date.now()
    const timer = setTimeout(() => {
      // Skip loading overlay if page loaded fast enough
      if (Date.now() - start < 300) { setLoading(false); return }
      setLoading(false)
    }, 600)
    return () => clearTimeout(timer)
  }, [])

  // No navbar on dashboard/onboarding
  const hideNav = ['/dashboard', '/onboarding'].some(p => location.pathname.startsWith(p))

  if (loading) return <LoadingStrand />

  return (
    <>
      <CustomCursor />
      {!hideNav && <Navbar />}
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/onboarding" element={<Onboarding />} />
        <Route path="/dashboard" element={<Dashboard />} />
      </Routes>
      <ThemeSwitcher />
    </>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AppInner />
    </BrowserRouter>
  )
}
