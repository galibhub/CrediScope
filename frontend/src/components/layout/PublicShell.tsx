import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Menu, X } from 'lucide-react'
import { Link, Outlet, useLocation } from 'react-router-dom'

const publicLinks = [
  { label: 'Home', to: '/' },
  { label: 'Features', to: '/#features' },
  { label: 'How it works', to: '/#how-it-works' },
  { label: 'Methodology', to: '/methodology' },
  { label: 'About', to: '/about' },
  { label: 'Try Demo', to: '/demo' },
]

export function PublicShell() {
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()
  const previousLocation = useRef(`${location.pathname}${location.hash}`)

  useEffect(() => {
    const currentLocation = `${location.pathname}${location.hash}`
    const locationChanged = currentLocation !== previousLocation.current
    previousLocation.current = currentLocation
    if (!locationChanged) return
    if (location.hash) {
      requestAnimationFrame(() => document.getElementById(location.hash.slice(1))?.scrollIntoView())
    } else {
      window.scrollTo(0, 0)
    }
  }, [location.pathname, location.hash])

  useEffect(() => {
    if (!menuOpen) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [menuOpen])

  return (
    <div className="public-site">
      <a className="skip-link" href="#public-main">Skip to content</a>
      <header className="public-header">
        <Link className="public-brand" to="/" onClick={() => setMenuOpen(false)} aria-label="CrediScope home">
          <span className="public-brand-mark" aria-hidden="true"><i /><i /><i /><i /></span>
          <span>CrediScope</span>
        </Link>
        <button
          className="public-menu-toggle"
          type="button"
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={menuOpen}
          aria-controls="public-primary-nav"
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X size={21} /> : <Menu size={21} />}
        </button>
        <nav id="public-primary-nav" className={`public-nav${menuOpen ? ' is-open' : ''}`} aria-label="Public navigation">
          {publicLinks.map(({ label, to }) => (
            <Link key={label} to={to} onClick={() => setMenuOpen(false)}>{label}</Link>
          ))}
          <Link className="public-nav-cta" to="/workspace" onClick={() => setMenuOpen(false)}>
            Launch Workspace <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </nav>
      </header>
      <main id="public-main" className="public-main" tabIndex={-1}>
        <Outlet />
      </main>
      <footer className="public-footer">
        <div className="public-container public-footer-inner">
          <div>
            <Link className="public-footer-brand" to="/">CrediScope</Link>
            <p>Explainable credit-risk research, presented with care.</p>
            <p className="public-footer-disclaimer">Academic research prototype · Not a lending or approval system</p>
          </div>
          <nav aria-label="Footer navigation">
            <Link to="/">Home</Link>
            <Link to="/about">About</Link>
            <Link to="/methodology">Methodology</Link>
            <Link to="/demo">Demo</Link>
            <Link to="/workspace">Workspace</Link>
            <Link to="/about#responsible-use">Privacy &amp; disclaimer</Link>
          </nav>
        </div>
      </footer>
    </div>
  )
}
