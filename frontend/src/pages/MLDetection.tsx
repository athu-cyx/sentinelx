import { useState } from 'react'
import type { SecurityEvent } from '../lib/api'
import { dateLabel, pretty } from '../lib/api'
import { Badge, Empty, MetricGrid, Notice, Panel, Table } from '../components/OperationsUI'
const outcome = (event: SecurityEvent) => {
  if (event.ml_telemetry && typeof event.ml_telemetry.anomaly==='boolean') return event.ml_telemetry.anomaly?'anomalous':'normal'
  // Legacy rows only explicitly recorded ML anomaly messages. Do not infer normal or accuracy.
  if(event.status==='detected' && ['Unusual security behavior detected by ML model.','Suspicious activity detected by both Rule-based detection and Machine Learning.'].includes(event.description||'')) return 'legacy anomaly'
  return 'not recorded'
}
export default function MLDetection({events}: {events:SecurityEvent[]}) {
  const [filter,setFilter]=useState('all')
  const [selected,setSelected]=useState('')
  const verified=events.filter(e=>e.ml_telemetry&&typeof e.ml_telemetry.anomaly==='boolean')
  const rows=events.filter(e=>filter==='all'||outcome(e)===filter)
  const item=events.find(e=>e.id===selected)
  return <div className="ops-page">
    <MetricGrid items={[{label:'Recorded ML predictions',value:verified.length},{label:'ML anomalies',value:verified.filter(e=>e.ml_telemetry?.anomaly).length,tone:'#fb923c'},{label:'Normal predictions',value:verified.filter(e=>e.ml_telemetry?.anomaly===false).length,tone:'#4ade80'},{label:'Legacy / no telemetry',value:events.length-verified.length,detail:'Latest 100 events'}]}/>
    <Panel title="ML Detection results" subtitle="Predictions from the existing backend model, captured when events are processed." actions={<select value={filter} aria-label="Prediction filter" onChange={e=>setFilter(e.target.value)}><option value="all">All records</option>{['anomalous','normal','legacy anomaly','not recorded'].map(v=><option key={v}>{v}</option>)}</select>}>
      {!verified.length&&<Notice>Detailed prediction telemetry will appear for newly processed events after the backend update. Older events may only include a detection reason.</Notice>}
      {rows.length?<Table headings={['Time','Event type','Source IP','Prediction','Rule hit','Severity','Details']}>{rows.map(e=><tr key={e.id}><td>{dateLabel(e.timestamp)}</td><td>{pretty(e.event_type)}</td><td>{e.source_ip||'—'}</td><td><Badge value={outcome(e)}/></td><td>{e.ml_telemetry?e.ml_telemetry.rule_detected?'Yes':'No':'—'}</td><td><Badge value={e.severity}/></td><td><button className="ops-button" onClick={()=>setSelected(e.id)}>View</button></td></tr>)}</Table>:<Empty>No records match this filter.</Empty>}
    </Panel>
    {item&&<Panel title="Prediction details" actions={<button className="ops-button" onClick={()=>setSelected('')}>Close</button>}><p className="ops-description">{item.description||'No detection description available.'}</p>{item.ml_telemetry?<div className="ops-details">{Object.entries(item.ml_telemetry.features||{}).map(([k,v])=><div key={k}><small>{pretty(k)}</small><strong>{v}</strong></div>)}</div>:<Notice>Feature values were not stored for this event.</Notice>}</Panel>}
  </div>
}
