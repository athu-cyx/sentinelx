import { useState } from 'react'
import type { DashboardStats, Incident, SecurityEvent } from '../lib/api'
import { downloadCSV } from '../lib/reports'
import { MetricGrid, Panel, Notice } from '../components/OperationsUI'

export default function Reports({stats,events,incidents,errors}: {stats:DashboardStats|null;events:SecurityEvent[];incidents:Incident[];errors:Partial<Record<string,string>>}) {
  const [severity,setSeverity]=useState('all')
  const eventRows=events.filter(e=>severity==='all'||e.severity===severity)
  const incidentRows=incidents.filter(e=>severity==='all'||e.severity===severity)
  return <div className="ops-page">
    <MetricGrid items={[{label:'Total recorded events',value:stats?.total_events??'—'},{label:'Exportable events',value:events.length,detail:'Latest 100'},{label:'Exportable incidents',value:incidents.length,detail:'Latest 10'}]}/>
    <Panel title="Export reports" subtitle="Generate CSV reports from your currently authorized data." actions={<select value={severity} aria-label="Severity filter" onChange={e=>setSeverity(e.target.value)}><option value="all">All severities</option>{['critical','high','medium','low'].map(s=><option key={s}>{s}</option>)}</select>}>
      {Object.keys(errors).length>0&&<Notice error>Some data sources failed to refresh. Affected exports are disabled until data is available.</Notice>}
      <div className="ops-report-list">
        <div><div><strong>Security Events</strong><p>{eventRows.length} matching events</p></div><button className="ops-button primary" disabled={!!errors.events||!eventRows.length} onClick={()=>downloadCSV('events',['ID','Timestamp','Event type','Source IP','Username','Severity','Risk','Status','Description'],eventRows.map(e=>[e.id,e.timestamp,e.event_type,e.source_ip,e.username,e.severity,e.risk_score,e.status,e.description]))}>Export CSV</button></div>
        <div><div><strong>Incidents</strong><p>{incidentRows.length} matching incidents</p></div><button className="ops-button primary" disabled={!!errors.incidents||!incidentRows.length} onClick={()=>downloadCSV('incidents',['Incident','Created','Type','Source IP','Username','Severity','Risk','Status','Description'],incidentRows.map(e=>[e.incident_number,e.created_at,e.threat_type,e.source_ip,e.username,e.severity,e.risk_score,e.status,e.description]))}>Export CSV</button></div>
        <div><div><strong>Security overview</strong><p>Aggregate dashboard counts · all severities</p></div><button className="ops-button primary" disabled={!!errors.stats||!stats} onClick={()=>{if(stats)downloadCSV('overview',['Metric','Value'],[['Total events',stats.total_events],['Threats detected',stats.threats_detected],['Critical',stats.critical_count],['High',stats.high_count],['Medium',stats.medium_count],['Low',stats.low_count],['High-risk source IPs',stats.blocked_ips]])}}>Export CSV</button></div>
      </div>
    </Panel><Notice>Reports contain sensitive security data. Store and share them only with authorized recipients.</Notice>
  </div>
}
