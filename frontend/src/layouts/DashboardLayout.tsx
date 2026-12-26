import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  Activity,
  Bell,
  BrainCircuit,
  Building2,
  ChartNoAxesCombined,
  FileText,
  LayoutDashboard,
  LogOut,
  Plug,
  Radio,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react'
import '../App.css'

const navigation = [
  {
    title: 'MONITOR',
    items: [
      { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
      { label: 'Security Events', path: '/security-events', icon: Activity },
      { label: 'Incidents', path: '/incidents', icon: ShieldAlert },
      { label: 'Threat Analytics', path: '/threat-analytics', icon: ChartNoAxesCombined },
      { label: 'Threat Intelligence', path: '/threat-intelligence', icon: Radio },
    ],
  },
  {
    title: 'ANALYZE',
    items: [
      { label: 'AI Security Copilot', path: '/ai-copilot', icon: BrainCircuit },
      { label: 'ML Detection', path: '/ml-detection', icon: ShieldCheck },
      { label: 'Reports', path: '/reports', icon: FileText },
    ],
  },
  {
    title: 'SYSTEM',
    items: [
      { label: 'Integrations', path: '/integrations', icon: Plug },
      { label: 'Organizations', path: '/organizations', icon: Building2 },
      { label: 'Users', path: '/users', icon: Users },
      { label: 'Notifications', path: '/notifications', icon: Bell },
      { label: 'Settings', path: '/settings', icon: Settings },
    ],
  },
]

export default function DashboardLayout() {
  const navigate = useNavigate()
  const user = JSON.parse(localStorage.getItem('sentinelx_user') || '{}')

  function handleLogout() {
    localStorage.removeItem('sentinelx_access_token')
    localStorage.removeItem('sentinelx_user')
    navigate('/login', { replace: true })
    window.location.reload()
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">S</div>
          <div>
            <h1>SentinelX</h1>
            <span>Security Operations</span>
          </div>
        </div>

        <nav className="navigation">
          {navigation.map((group) => (
            <div key={group.title}>
              <p className="nav-label">{group.title}</p>
              {group.items.map(({ label, path, icon: Icon }) => (
                <NavLink
                  key={path}
                  to={path}
                  className={({ isActive }) =>
                    `nav-item ${isActive ? 'active' : ''}`
                  }
                >
                  <Icon size={17} />
                  <span>{label}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="system-status">
          <div className="status-dot" />
          <div>
            <strong>SentinelX API</strong>
            <span>Security monitoring</span>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <p className="eyebrow">SECURITY OPERATIONS CENTER</p>
            <h2>SentinelX Console</h2>
          </div>

          <div className="topbar-actions">
            <div className="live-status">
              <span />
              MONITORING CONSOLE
            </div>

            <div className="profile">
              <div className="avatar">
                {String(user.username || 'U').slice(0, 2).toUpperCase()}
              </div>
              <div>
                <strong>{user.username || 'User'}</strong>
                <span>{user.role || 'Viewer'}</span>
              </div>
            </div>

            <button
              className="icon-button"
              onClick={handleLogout}
              title="Logout"
              aria-label="Logout"
            >
              <LogOut size={17} />
            </button>
          </div>
        </header>

        <div className="page-content">
          <Outlet />
        </div>

        <footer>
          SentinelX Security Platform · Security Operations Console
        </footer>
      </main>
    </div>
  )
}