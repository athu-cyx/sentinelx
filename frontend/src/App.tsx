import './App.css'
import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { LayoutDashboard, Activity, Siren, ChartNoAxesCombined, Radar, Bot, BrainCircuit, FileText, ShieldCheck, Plug, Settings as SettingsIcon, RefreshCw, LogOut } from 'lucide-react'
import ApiIntegrations from './ApiIntegrations'
import SuperAdminPanel from './SuperAdminPanel'
import Dashboard from './pages/Dashboard'
import ThreatAnalytics from './pages/ThreatAnalytics'
import SecurityEvents from './pages/SecurityEvents'
import Incidents from './pages/Incidents'
import ThreatIntelligence from './pages/ThreatIntelligence'
import AICopilot from './pages/AICopilot'
import MLDetection from './pages/MLDetection'
import Reports from './pages/Reports'
import Settings from './pages/Settings'
import { api, canInvestigate, errorMessage, pretty, readSession, SESSION_EXPIRED } from './lib/api'
import type { User } from './lib/api'
import { useOperations } from './lib/useOperations'
import { Notice } from './components/OperationsUI'

export default function App() {
  const [session,setSession] = useState(readSession)
  const [loginUsername,setLoginUsername] = useState('')
  const [loginPassword,setLoginPassword] = useState('')
  const [loginError,setLoginError] = useState('')
  const [loginLoading,setLoginLoading] = useState(false)
  function logout() {
    localStorage.removeItem('sentinelx_access_token')
    localStorage.removeItem('sentinelx_user')
    setSession(null)
    setLoginPassword('')
    setLoginUsername('')
  }
  useEffect(()=>{
    const expire = () => { logout(); setLoginError('Your session expired or is invalid. Please sign in again.') }
    window.addEventListener(SESSION_EXPIRED,expire)
    return ()=>window.removeEventListener(SESSION_EXPIRED,expire)
  },[])
  async function handleLogin(event:React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if(!loginUsername.trim()||!loginPassword) {setLoginError('Please enter your username and password.');return}
    setLoginLoading(true);setLoginError('')
    try {
      const result = await api<{access_token:string;user:User}>('/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:loginUsername.trim(),password:loginPassword})})
      if(!result.access_token||!result.user) throw new Error('Invalid login response.')
      localStorage.setItem('sentinelx_access_token',result.access_token)
      localStorage.setItem('sentinelx_user',JSON.stringify(result.user))
      setSession({token:result.access_token,user:result.user});setLoginPassword('')
    } catch(e){setLoginError(errorMessage(e))} finally {setLoginLoading(false)}
  }
  if(session) return <AuthenticatedApp key={session.token} user={session.user} onLogout={()=>{logout();setLoginError('')}}/>
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          background: 'radial-gradient(circle at top right, rgba(66,133,244,0.16), transparent 35%), #070b12',
          color: '#f5f7fb',
          fontFamily: 'Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: '430px',
            padding: '34px',
            borderRadius: '18px',
            border: '1px solid rgba(255,255,255,0.10)',
            background: 'rgba(13,19,31,0.94)',
            boxShadow: '0 24px 80px rgba(0,0,0,0.45)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '30px' }}>
            <div style={{ width: '48px', height: '48px', borderRadius: '12px', display: 'grid', placeItems: 'center', fontSize: '24px', fontWeight: 800, background: '#4285F4', color: '#fff' }}>
              S
            </div>
            <div>
              <h1 style={{ margin: 0, fontSize: '25px' }}>SentinelX</h1>
              <span style={{ fontSize: '12px', opacity: 0.55 }}>Security Operations Center</span>
            </div>
          </div>

          <div style={{ marginBottom: '24px' }}>
            <p style={{ margin: '0 0 7px', fontSize: '11px', letterSpacing: '0.12em', opacity: 0.55 }}>SECURE ACCESS</p>
            <h2 style={{ margin: 0, fontSize: '28px' }}>Welcome back</h2>
            <p style={{ margin: '8px 0 0', opacity: 0.58, fontSize: '14px' }}>
              Sign in to access the SentinelX security dashboard.
            </p>
          </div>

          <form onSubmit={handleLogin}>
            <label htmlFor="login-username" style={{ display: 'block', marginBottom: '7px', fontSize: '13px', fontWeight: 600 }}>Username</label>
            <input
              id="login-username"
              type="text"
              value={loginUsername}
              onChange={(event) => setLoginUsername(event.target.value)}
              placeholder="Enter username"
              autoComplete="username"
              disabled={loginLoading}
              style={{ width: '100%', boxSizing: 'border-box', padding: '13px 14px', marginBottom: '16px', borderRadius: '9px', border: '1px solid rgba(255,255,255,0.11)', background: '#0a101b', color: '#fff', outline: 'none' }}
            />

            <label htmlFor="login-password" style={{ display: 'block', marginBottom: '7px', fontSize: '13px', fontWeight: 600 }}>Password</label>
            <input
              id="login-password"
              type="password"
              value={loginPassword}
              onChange={(event) => setLoginPassword(event.target.value)}
              placeholder="Enter password"
              autoComplete="current-password"
              disabled={loginLoading}
              style={{ width: '100%', boxSizing: 'border-box', padding: '13px 14px', marginBottom: '14px', borderRadius: '9px', border: '1px solid rgba(255,255,255,0.11)', background: '#0a101b', color: '#fff', outline: 'none' }}
            />

            {loginError && (
              <div style={{ marginBottom: '14px', padding: '11px 12px', borderRadius: '9px', border: '1px solid rgba(255,80,80,0.25)', background: 'rgba(255,80,80,0.08)', fontSize: '13px' }}>
                {loginError}
              </div>
            )}

            <button
              type="submit"
              disabled={loginLoading}
              style={{ width: '100%', padding: '13px 16px', border: 0, borderRadius: '9px', background: '#4285F4', color: '#fff', fontWeight: 700, fontSize: '14px', cursor: loginLoading ? 'wait' : 'pointer', opacity: loginLoading ? 0.7 : 1 }}
            >
              {loginLoading ? 'Signing in...' : 'Sign in to SentinelX'}
            </button>
          </form>

          <div style={{ marginTop: '22px', paddingTop: '17px', borderTop: '1px solid rgba(255,255,255,0.07)', textAlign: 'center', fontSize: '11px', opacity: 0.45 }}>
            Protected Security Operations Environment
          </div>
        </div>
      </div>
    )
}
function AuthenticatedApp({user,onLogout}: {user:User;onLogout:()=>void}) {
  const location=useLocation()
  const navigate=useNavigate()
  const [autoRefresh,setAutoRefresh]=useState(()=>localStorage.getItem('sentinelx_auto_refresh')!=='false')
  const data=useOperations(autoRefresh)
  const canManage=canInvestigate(user.role)
  const groups=[
    {label:'MONITOR',links:[
      {path:'/dashboard',label:'Dashboard',icon:LayoutDashboard,show:true},
      {path:'/security-events',label:'Security Events',icon:Activity,show:true,count:data.events.length},
      {path:'/incidents',label:'Incidents',icon:Siren,show:true,count:data.incidents.length},
      {path:'/threat-analytics',label:'Threat Analytics',icon:ChartNoAxesCombined,show:true},
      {path:'/threat-intelligence',label:'Threat Intelligence',icon:Radar,show:true},
    ]},
    {label:'ANALYZE',links:[
      {path:'/ai-copilot',label:'AI Security Copilot',icon:Bot,show:canManage},
      {path:'/ml-detection',label:'ML Detection',icon:BrainCircuit,show:true},
      {path:'/reports',label:'Reports',icon:FileText,show:true},
    ]},
    {label:'SYSTEM',links:[
      {path:'/super-admin',label:'Super Admin',icon:ShieldCheck,show:user.role==='super_admin'},
      {path:'/integrations',label:'API Integrations',icon:Plug,show:user.role==='admin'},
      {path:'/settings',label:'Settings',icon:SettingsIcon,show:true},
    ]},
  ]
  const links=groups.flatMap(g=>g.links)
  const active=links.find(l=>l.path===location.pathname)
  const hasErrors=Object.keys(data.errors).length>0
  useEffect(()=>{window.scrollTo(0,0)},[location.pathname])
  function saveRefresh(value:boolean) {setAutoRefresh(value);localStorage.setItem('sentinelx_auto_refresh',String(value))}
  const updateIncident=(id:string,status:string)=>{data.updateIncident(id,status);void data.refresh()}
  const errorsForPage=(location.pathname==='/dashboard'?['stats','activity']:location.pathname==='/incidents'||location.pathname==='/ai-copilot'?['incidents']:location.pathname==='/threat-analytics'?['stats']:['/security-events','/threat-intelligence','/ml-detection'].includes(location.pathname)?['events']:[]) as (keyof typeof data.errors)[]
  const errorList=errorsForPage.filter(k=>data.errors[k])
  return <div className="app">
    <aside className="sidebar">
      <div className="brand"><div className="brand-icon">S</div><div><h1>SentinelX</h1><span>Security Operations</span></div></div>
      <nav className="navigation" aria-label="Main navigation">{groups.map(group=><div key={group.label}><p className="nav-label">{group.label}</p>{group.links.filter(l=>l.show).map(l=><button key={l.path} className={`nav-item ${location.pathname===l.path?'active':''}`} aria-current={location.pathname===l.path?'page':undefined} title={l.label} onClick={()=>navigate(l.path)}><l.icon size={17} aria-hidden="true"/><span className="nav-text">{l.label}</span>{'count' in l&&<b>{l.count}</b>}</button>)}</div>)}</nav>
      <div className="system-status"><div className="status-dot" style={{background: data.loading&&!data.lastSync?'#facc15':hasErrors?'#fb7185':'#22c55e'}}/><div><strong>{data.loading&&!data.lastSync?'Connecting…':hasErrors?'Data refresh incomplete':'API data connected'}</strong><span>{data.lastSync?'Last sync: '+data.lastSync.toLocaleTimeString():'Awaiting data'}</span></div></div>
    </aside>
    <main className="main-content">
      <header className="topbar"><div><p className="eyebrow">SECURITY OPERATIONS CENTER</p><h2>{active?.label||'Security Overview'}</h2></div><div className="topbar-actions">
        <div className="live-status" data-error={hasErrors}><span/>{hasErrors?'DATA ISSUE':autoRefresh?'AUTO REFRESH':'MANUAL REFRESH'}</div>
        <button className="icon-button" title="Refresh data" aria-label="Refresh data" disabled={data.loading} onClick={()=>void data.refresh()}><RefreshCw size={17} className={data.loading?'ops-spin':''}/></button>
        <button className="icon-button" title="Settings" aria-label="Settings" onClick={()=>navigate('/settings')}><SettingsIcon size={17}/></button>
        <div className="profile"><div className="avatar">{user.username.slice(0,2).toUpperCase()}</div><div><strong>{user.username}</strong><span>{pretty(user.role)}</span></div></div>
        <button className="icon-button" onClick={onLogout} title="Sign out" aria-label="Sign out"><LogOut size={17}/></button>
      </div></header>
      {errorList.length>0&&<Notice error>{errorList.map(k=>`${k}: ${data.errors[k]}`).join(' · ')}. Displayed data may be incomplete or stale. Use Refresh to retry.</Notice>}
      {!active?.show?<Notice error>You do not have access to this section.</Notice>:<>
        {data.loading&&!data.lastSync&&!hasErrors&&<p className="ops-muted ops-loading">Loading security data…</p>}
        {location.pathname==='/dashboard'&&<Dashboard dashboardStats={data.stats} activity={data.activity} canManage={canManage}/>}
        {location.pathname==='/security-events'&&<SecurityEvents securityEvents={data.events}/>}
        {location.pathname==='/incidents'&&<Incidents incidents={data.incidents} canManage={canManage} onUpdate={updateIncident}/>}
        {location.pathname==='/threat-analytics'&&(data.stats?<ThreatAnalytics dashboardStats={data.stats}/>:<Notice>Waiting for dashboard statistics.</Notice>)}
        {location.pathname==='/threat-intelligence'&&<ThreatIntelligence events={data.events}/>}
        {location.pathname==='/ai-copilot'&&<AICopilot key={location.search} incidents={data.incidents}/>}
        {location.pathname==='/ml-detection'&&<MLDetection events={data.events}/>}
        {location.pathname==='/reports'&&<Reports stats={data.stats} events={data.events} incidents={data.incidents} errors={data.errors}/>}
        {location.pathname==='/integrations'&&<section id="api-integrations" style={{marginTop:24}}><ApiIntegrations/></section>}
        {location.pathname==='/super-admin'&&<SuperAdminPanel/>}
        {location.pathname==='/settings'&&<Settings user={user} autoRefresh={autoRefresh} onAutoRefresh={saveRefresh} onLogout={onLogout}/>}
      </>}
      <footer>SentinelX Security Platform · v1.0.0</footer>
    </main>
  </div>
}
