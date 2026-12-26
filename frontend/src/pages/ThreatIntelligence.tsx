import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { SecurityEvent } from '../lib/api'
import { dateLabel, pretty } from '../lib/api'
import { Badge, Empty, MetricGrid, Panel, Table } from '../components/OperationsUI'
export default function ThreatIntelligence({events}: {events:SecurityEvent[]}) {
  const navigate = useNavigate()
  const [search,setSearch] = useState('')
  const [selected,setSelected] = useState('')
  const sources = useMemo(()=>{
    const map = new Map<string,SecurityEvent[]>()
    for (const event of events) {
      const ip=event.source_ip?.trim()
      if(!ip)continue
      map.set(ip,[...(map.get(ip)||[]),event])
    }
    return [...map].map(([ip,rows])=>({ip,rows,count:rows.length,detected:rows.filter(e=>e.status==='detected').length,peak:Math.max(...rows.map(e=>e.risk_score||0)),latest:rows.reduce((a,b)=>Date.parse(a.timestamp)>=Date.parse(b.timestamp)?a:b)})).sort((a,b)=>b.peak-a.peak||b.detected-a.detected||b.count-a.count)
  },[events])
  const filtered = sources.filter(s=>s.ip.toLowerCase().includes(search.trim().toLowerCase()) || s.rows.some(e=>pretty(e.event_type).toLowerCase().includes(search.toLowerCase())))
  const detail=sources.find(s=>s.ip===selected)
  return <div className="ops-page">
    <MetricGrid items={[{label:'Observed source IPs',value:sources.length},{label:'Sources with detections',value:sources.filter(s=>s.detected>0).length,tone:'#fb923c'},{label:'Repeated sources',value:sources.filter(s=>s.count>1).length},{label:'Events reviewed',value:events.length,detail:'Up to 100 recent events'}]}/>
    <Panel title="Observed indicators" subtitle="Internal telemetry from SentinelX. External reputation feeds are not configured." actions={<input aria-label="Search indicators" placeholder="Search IP or event type" value={search} onChange={e=>setSearch(e.target.value)}/>}>
      {filtered.length?<Table headings={['Source IP','Observations','Detected','Peak risk','Last seen','Details']}>{filtered.map(s=><tr key={s.ip} className={selected===s.ip?'selected':''}><td className="ops-mono">{s.ip}</td><td>{s.count}</td><td>{s.detected}</td><td>{s.peak}/100</td><td>{dateLabel(s.latest.timestamp)}</td><td><button className="ops-button" onClick={()=>setSelected(s.ip)}>View</button></td></tr>)}</Table>:<Empty>No matching source indicators found.</Empty>}
    </Panel>
    {detail&&<Panel title={`Indicator · ${detail.ip}`} subtitle="Observed activity does not establish that a source is malicious." actions={<button className="ops-button" onClick={()=>setSelected('')}>Close</button>}>
      <Table headings={['Time','Event type','User','Risk','Severity','Status']}>{detail.rows.map(e=><tr key={e.id}><td>{dateLabel(e.timestamp)}</td><td>{pretty(e.event_type)}</td><td>{e.username||'—'}</td><td>{e.risk_score}</td><td><Badge value={e.severity}/></td><td><Badge value={e.status}/></td></tr>)}</Table>
      <button className="ops-button" onClick={()=>navigate('/security-events')}>Open Security Events</button>
    </Panel>}
  </div>
}
