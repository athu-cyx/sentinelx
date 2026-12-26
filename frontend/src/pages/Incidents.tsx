import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, dateLabel, errorMessage, pretty } from '../lib/api'
import type { Incident } from '../lib/api'
import { Badge, Empty, MetricGrid, Notice, Panel, Table } from '../components/OperationsUI'

const statuses = ['open', 'investigating', 'contained', 'resolved']
export default function Incidents({incidents, canManage, onUpdate}: {incidents: Incident[]; canManage: boolean; onUpdate: (id: string, status: string) => void}) {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [severity, setSeverity] = useState('all')
  const [status, setStatus] = useState('all')
  const [selectedId, setSelectedId] = useState<string|null>(null)
  const [busy, setBusy] = useState(false)
  const [analysis, setAnalysis] = useState('')
  const [aiError, setAiError] = useState('')
  const [analyzing, setAnalyzing] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const filtered = useMemo(() => incidents.filter(i => (severity === 'all' || i.severity === severity) && (status === 'all' || i.status === status) && [i.incident_number,i.threat_type,i.source_ip,i.username,i.description].some(v=>String(v||'').toLowerCase().includes(search.trim().toLowerCase()))), [incidents, search, severity, status])
  const selected = selectedId===null ? incidents[0]||null : incidents.find(i => i.incident_number === selectedId) || null
  function select(i: Incident) { setSelectedId(i.incident_number); setMessage(''); setError(''); setAnalysis(''); setAiError('') }
  async function analyze(i:Incident) {
    setSelectedId(i.incident_number); setAnalyzing(true); setAiError(''); setAnalysis('')
    try {
      const result=await api<{ai_analysis:{success:boolean;analysis?:string;message?:string}}>('/api/incidents/'+encodeURIComponent(i.incident_number)+'/analyze',{method:'POST'})
      if (!result.ai_analysis?.success || !result.ai_analysis.analysis) throw new Error(result.ai_analysis?.analysis || result.ai_analysis?.message || 'AI service returned no analysis.')
      setAnalysis(result.ai_analysis.analysis)
    } catch(e) {setAiError(errorMessage(e))} finally {setAnalyzing(false)}
  }
  async function changeStatus(i: Incident, next: string) {
    setBusy(true); setError(''); setMessage('')
    try {
      const data = await api<{status:string}>(`/api/incidents/${encodeURIComponent(i.incident_number)}/status?status=${encodeURIComponent(next)}`, {method:'PATCH'})
      onUpdate(i.incident_number, data.status); setMessage('Incident status updated.')
    } catch(e) { setError(errorMessage(e)) } finally { setBusy(false) }
  }
  return <div className="ops-page">
    <MetricGrid items={[
      {label:'Loaded incidents',value:incidents.length,detail:'Latest 10 incidents'},
      {label:'Critical incidents',value:incidents.filter(i=>i.severity==='critical').length,tone:'#fb7185'},
      {label:'Open incidents',value:incidents.filter(i=>i.status==='open').length,tone:'#fb923c'},
      {label:'Investigating',value:incidents.filter(i=>i.status==='investigating').length,tone:'var(--sx-gold)'},
    ]}/>
    <Panel title="Incident Feed" subtitle="Monitor, investigate and manage security incidents.">
      <div className="ops-filters">
        <input aria-label="Search incidents" placeholder="Search ID, IP, username…" value={search} onChange={e=>setSearch(e.target.value)}/>
        <select aria-label="Severity" value={severity} onChange={e=>setSeverity(e.target.value)}><option value="all">All severities</option>{['critical','high','medium','low'].map(v=><option key={v}>{v}</option>)}</select>
        <select aria-label="Status" value={status} onChange={e=>setStatus(e.target.value)}><option value="all">All statuses</option>{statuses.map(v=><option key={v}>{v}</option>)}</select>
      </div>
      <p className="ops-muted">Showing {filtered.length} of {incidents.length} loaded incidents</p>
      {filtered.length ? <Table headings={['Incident ID','Incident type','Source IP','Severity','Risk','Status','Details']}>{filtered.map(i=><tr key={i.incident_number} className={selected?.incident_number===i.incident_number?'selected':''}><td>{i.incident_number}</td><td>{pretty(i.threat_type)}</td><td>{i.source_ip||'—'}</td><td><Badge value={i.severity}/></td><td>{i.risk_score}</td><td><Badge value={i.status}/></td><td><button className="ops-button" disabled={busy||analyzing} onClick={()=>select(i)}>View</button></td></tr>)}</Table> : <Empty>No incidents match the selected filters.</Empty>}
    </Panel>
    {selected && <Panel title={`Incident details · ${selected.incident_number}`} actions={<button className="ops-button" disabled={busy||analyzing} onClick={()=>setSelectedId('')}>Close</button>}>
      <div className="ops-details">{[['Incident type',pretty(selected.threat_type)],['Source IP',selected.source_ip],['Username',selected.username],['Risk score',`${selected.risk_score}/100`],['Organization',selected.organization_name],['Detected at',dateLabel(selected.created_at)]].map(([k,v])=><div key={k}><small>{k}</small><strong>{v||'—'}</strong></div>)}</div>
      <p className="ops-description">{selected.description||'No description available.'}</p>
      {canManage ? <div className="ops-actions"><label>Incident status <select aria-label="Update status" value={selected.status} disabled={busy||analyzing} onChange={e=>void changeStatus(selected,e.target.value)}>{statuses.map(v=><option key={v}>{v}</option>)}</select></label><button className="ops-button primary" disabled={busy||analyzing} onClick={()=>void analyze(selected)}>{analyzing?'Analyzing…':'Run AI analysis'}</button><button className="ops-button" disabled={analyzing||busy} onClick={()=>navigate('/ai-copilot?incident='+encodeURIComponent(selected.incident_number))}>Open in AI Security Copilot</button></div> : <Notice>Your role has read-only access to incidents.</Notice>}
      {canManage&&<div className="ops-inline-analysis"><h4>AI Security Analysis</h4>{import.meta.env.VITE_API_BASE_URL === '/' && <p className="ops-muted">Cloud AI receives threat category, severity and risk score, not raw incident details.</p>}{analysis?<div className="ops-analysis">{analysis}</div>:<p className="ops-muted">{analyzing?'Waiting for AI analysis…':'Run AI analysis for a threat summary, risk explanation and recommended response.'}</p>}{aiError&&<Notice error>{aiError}</Notice>}</div>}
      {message && <Notice>{message}</Notice>}{error && <Notice error>{error}</Notice>}
    </Panel>}
  </div>
}
