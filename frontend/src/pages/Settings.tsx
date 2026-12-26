import type { User } from '../lib/api'
import { organizationLabel, pretty } from '../lib/api'
import { Panel } from '../components/OperationsUI'
export default function Settings({user,autoRefresh,onAutoRefresh,onLogout}: {user:User;autoRefresh:boolean;onAutoRefresh:(v:boolean)=>void;onLogout:()=>void}) {
  return <div className="ops-page"><Panel title="Account" subtitle="Current authenticated SentinelX account">
    <div className="ops-details">{[['Username',user.username],['Email',user.email],['Role',pretty(user.role)],['Organization',organizationLabel(user)]].map(([k,v])=><div key={k}><small>{k}</small><strong>{v||'—'}</strong></div>)}</div>
  </Panel><Panel title="Monitoring preferences"><label className="ops-setting"><span><strong>Auto-refresh</strong><small>Refresh security statistics, events and incidents every 30 seconds. Saved in this browser.</small></span><input type="checkbox" checked={autoRefresh} onChange={e=>onAutoRefresh(e.target.checked)}/></label></Panel>
  <Panel title="Session"><div className="ops-actions"><button className="ops-button" onClick={onLogout}>Sign out</button></div><p className="ops-muted">Account and access changes are managed by your administrator.</p></Panel></div>
}
