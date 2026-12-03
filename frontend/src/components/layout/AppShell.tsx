import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  Activity, BarChart3, FileSpreadsheet, FolderClock, Gauge, House,
  Menu, Network, ShieldCheck, X,
} from 'lucide-react'
import { PlatformDataProvider } from '../../hooks/PlatformDataProvider'
import { usePlatformData } from '../../hooks/usePlatformData'

const navItems = [
  { to: '/workspace', label: 'Overview', icon: Gauge },
  { to: '/workspace/assessments/new', label: 'New Assessment', icon: Activity },
  { to: '/workspace/assessments/batch', label: 'Batch Assessment', icon: FileSpreadsheet },
  { to: '/workspace/history', label: 'Prediction History', icon: FolderClock },
  { to: '/workspace/insights', label: 'Model Insights', icon: BarChart3 },
]

const titles: Record<string, { title: string; description: string }> = {
  '/workspace': { title: 'Credit risk overview', description: 'Offline model evaluation and research activity' },
  '/workspace/overview': { title: 'Credit risk overview', description: 'Offline model evaluation and research activity' },
  '/workspace/assessments/new': { title: 'New Assessment', description: 'Run one assessment with the saved model' },
  '/workspace/assessments/batch': { title: 'Batch Assessment', description: 'Validate and assess CSV records' },
  '/workspace/history': { title: 'Prediction History', description: 'Review records saved with user consent' },
  '/workspace/insights': { title: 'Model Insights', description: 'Evaluation metrics and model explanations' },
  '/workspace/system': { title: 'System Information', description: 'Live model, API and database status' },
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const location = useLocation()
  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `nav-link${isActive ? ' nav-link-active' : ''}`

  return (
    <aside className="sidebar" aria-label="Main navigation">
      <Link className="brand-lockup" to="/" onClick={onNavigate} aria-label="CrediScope home">
        <div className="brand-mark" aria-hidden="true"><span /><span /><span /><span /></div>
        <div>
          <div className="brand-name">CrediScope</div>
          <div className="brand-caption">Credit risk research</div>
        </div>
      </Link>

      <nav className="sidebar-nav">
        <div className="nav-home">
          <NavLink to="/" end className={linkClass} onClick={onNavigate} aria-label="Back to website home">
            <House size={18} strokeWidth={1.8} aria-hidden="true" />
            <span>Home</span>
          </NavLink>
        </div>
        <div className="nav-section-label">WORKSPACE</div>
        <div className="nav-primary">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/workspace'} className={linkClass} onClick={onNavigate}>
              <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </div>
        <div className="nav-secondary">
          <div className="nav-divider" />
          <div className="nav-section-label nav-section-label-secondary">PLATFORM</div>
          <NavLink to="/workspace/system" className={linkClass} onClick={onNavigate}>
            <Network size={18} strokeWidth={1.8} aria-hidden="true" />
            <span>System Information</span>
          </NavLink>
        </div>
      </nav>

      <div className="sidebar-spacer" />
      <div className="sidebar-note">
        <ShieldCheck size={16} aria-hidden="true" />
        <p>Academic research prototype. Estimates are not lending decisions.</p>
      </div>
      <div className="sidebar-footer">
        <span className="sidebar-footer-mark" aria-hidden="true" />
        <div className="sidebar-footer-copy"><strong>CrediScope</strong><span>Local research workspace</span></div>
      </div>
      <span className="sr-only" aria-live="polite">Current section: {titles[location.pathname]?.title ?? 'Overview'}</span>
    </aside>
  )
}

function AppShellLayout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const location = useLocation()
  const platform = usePlatformData()
  const apiLabel = platform.loading
    ? 'Checking API'
    : platform.apiReachable
      ? 'API connected'
      : platform.apiReachable === false
        ? 'API unavailable'
        : 'API status unknown'

  const closeMenu = useCallback(() => {
    setMenuOpen(false)
    requestAnimationFrame(() => menuButtonRef.current?.focus())
  }, [])

  useEffect(() => {
    if (!menuOpen) return
    closeButtonRef.current?.focus()
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeMenu()
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [menuOpen, closeMenu])

  return (
    <div className="app-frame">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <div className="desktop-sidebar"><Sidebar /></div>
      {menuOpen && (
        <div className="mobile-nav-layer">
          <button className="mobile-nav-backdrop" aria-label="Dismiss navigation backdrop" onClick={closeMenu} />
          <div className="mobile-nav-panel" id="workspace-mobile-navigation" aria-label="Mobile navigation">
            <button ref={closeButtonRef} className="button button-ghost mobile-nav-close" onClick={closeMenu} aria-label="Close navigation" type="button">
              <X size={18} />
            </button>
            <Sidebar onNavigate={closeMenu} />
          </div>
        </div>
      )}

      <div className="app-main-column">
        <header className="topbar">
          <button ref={menuButtonRef} className="button button-ghost mobile-menu-button" onClick={() => setMenuOpen(true)} aria-label="Open navigation" aria-expanded={menuOpen} aria-controls="workspace-mobile-navigation" type="button">
            <Menu size={20} />
          </button>
          <div className="workspace-context" aria-hidden="true">LOCAL RESEARCH WORKSPACE <span>·</span> {titles[location.pathname]?.title ?? 'CrediScope'}</div>
          <div className="topbar-meta">
            <span className="integration-pill" role="status"><span className={`status-dot${platform.apiReachable ? ' status-dot-ready' : ' status-dot-muted'}`} />{apiLabel}</span>
          </div>
        </header>
        <main id="main-content" className="main-content" tabIndex={-1}>
          <Outlet />
        </main>
        <footer className="app-footer">
          <span>CrediScope · Academic research prototype</span>
          <span>Uncalibrated estimates · Two-year horizon</span>
        </footer>
      </div>
    </div>
  )
}

export function AppShell() {
  return <PlatformDataProvider><AppShellLayout /></PlatformDataProvider>
}
