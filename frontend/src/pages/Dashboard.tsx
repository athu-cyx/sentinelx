import { Activity as ActivityIcon, ShieldAlert, Siren, Network, ArrowRight, Bot } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import type { Activity, DashboardStats } from '../lib/api'
import { Empty, MetricGrid, Panel } from '../components/OperationsUI'

export default function Dashboard({dashboardStats:stats,activity,canManage}: {dashboardStats:DashboardStats|null;activity:Activity[];canManage:boolean}) {
  const navigate=useNavigate()
  const lastHour=Math.floor(Date.now()/3600000)*3600000
  const bucketMap=new Map(activity.map(a=>[Math.floor(Date.parse(a.time)/3600000)*3600000,a.count]))
  const hours=Array.from({length:25},(_,i)=>({time:lastHour-(24-i)*3600000,count:bucketMap.get(lastHour-(24-i)*3600000)||0}))
  const max=Math.ceil(Math.max(2,...hours.map(h=>h.count))/2)*2
  const severity=[{label:'Critical',count:stats?.critical_count||0,color:'#ef4444'},{label:'High',count:stats?.high_count||0,color:'#f97316'},{label:'Medium',count:stats?.medium_count||0,color:'#eab308'},{label:'Low',count:stats?.low_count||0,color:'#22c55e'}]
  const sum=severity.reduce((n,v)=>n+v.count,0)
  let end=0
  const stops=severity.map(s=>{const start=end;end+=sum?s.count/sum*100:0;return `${s.color} ${start}% ${end}%`})
  const donut=sum?`conic-gradient(${stops.join(',')})`:'var(--sx-ring-track)'
  return <div className="ops-page sx-dashboard">
    <section className="sx-command-hero">
      <div className="sx-command-art" aria-hidden="true" />
      <div className="sx-command-intro">
        <h3>See the unseen.<br/><em>Secure what matters.</em></h3>
        <p>Open your incident workspace or ask the AI Copilot to investigate security issues.</p>
        <div className="ops-actions"><button className="ops-button" onClick={()=>navigate('/incidents')}>Open Incidents <ArrowRight size={15}/></button>{canManage&&<button className="ops-button primary" onClick={()=>navigate('/ai-copilot')}><Bot size={17}/> Ask AI Copilot</button>}</div>
      </div>
    </section>
    <MetricGrid items={[{label:'Total events',value:stats?.total_events??'—',detail:'All recorded events',icon:<ActivityIcon size={20}/>},{label:'Threats detected',value:stats?.threats_detected??'—',tone:'var(--sx-high)',detail:'Detected security events',icon:<ShieldAlert size={20}/>},{label:'Critical threats',value:stats?.critical_threats??'—',tone:'var(--sx-critical)',icon:<Siren size={20}/>},{label:'High-risk source IPs',value:stats?.blocked_ips??'—',detail:'Unique high / critical sources',icon:<Network size={20}/>}]}/>
    <div className="dashboard-grid ops-dashboard-grid">
      <Panel title="Security event activity" subtitle="Hourly events in the last 24 hours" actions={<button className="ops-button" onClick={()=>navigate('/security-events')}>View events</button>}>
        {activity.length===0?<Empty>No hourly event data available.</Empty>:<div className="ops-chart"><div className="ops-chart-scale"><span>{max}</span><span>{Math.round(max/2)}</span><span>0</span></div><div className="ops-chart-main"><div className="ops-chart-bars">{hours.map((h,index)=><div key={h.time} className="ops-chart-slot" title={`${new Date(h.time).toLocaleString()}: ${h.count} events`}><div style={{height:`${h.count/max*100}%`,animationDelay:`${index*18}ms`}}/></div>)}</div><div className="ops-chart-labels">{[0,6,12,18,24].map(i=><span key={i}>{new Date(hours[i].time).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',hour12:false})}</span>)}</div></div></div>}
      </Panel>
      <Panel title="Threat Severity" subtitle="Current event severity distribution"><div className="severity-content"><div className="donut" style={{background:donut}}><div><strong>{stats?.total_events??'—'}</strong><span>Events</span></div></div><div className="severity-list">{severity.map(s=><div key={s.label}><span><i style={{background:s.color,width:8,height:8,borderRadius:'50%',display:'inline-block'}}/>{s.label}</span><strong>{stats?s.count:'—'}</strong></div>)}</div></div><button className="ops-button" onClick={()=>navigate('/threat-analytics')}>Open analytics</button></Panel>
    </div>

  </div>
}
