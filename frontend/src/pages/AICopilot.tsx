import { useState } from 'react'
import type { FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api, errorMessage, pretty } from '../lib/api'
import type { Incident } from '../lib/api'
import { Empty, Notice, Panel, Badge } from '../components/OperationsUI'

type Message = {role:'user'|'assistant';content:string}
const prompts = ['What security issues need attention?', 'What should I investigate first?', 'How can I improve my security posture?']

export default function AICopilot({incidents}: {incidents: Incident[]}) {
  const [params] = useSearchParams()
  const [id, setId] = useState(params.get('incident') || '')
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const [analysis,setAnalysis] = useState('')
  const [question,setQuestion] = useState('')
  const [messages,setMessages] = useState<Message[]>([])
  const [asking,setAsking] = useState(false)
  const [chatError,setChatError] = useState('')
  const selected = incidents.find(i=>i.incident_number===id)
  async function run() {
    if (!selected || busy || asking) return
    setBusy(true); setError(''); setAnalysis('')
    try {
      const data = await api<{ai_analysis:{success:boolean;analysis?:string;message?:string}}>( '/api/incidents/'+encodeURIComponent(selected.incident_number)+'/analyze', {method:'POST'})
      if (!data.ai_analysis?.success || !data.ai_analysis.analysis) throw new Error(data.ai_analysis?.analysis || data.ai_analysis?.message || 'AI service returned no analysis.')
      setAnalysis(data.ai_analysis.analysis)
    } catch(e) { setError(errorMessage(e)) } finally {setBusy(false)}
  }
  async function ask(e:FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const q=question.trim()
    if (!q || asking || busy || (id&&!selected)) return
    setAsking(true);setChatError('')
    const pending:Message={role:'user',content:q}
    setMessages(prev=>[...prev,pending]);setQuestion('')
    try {
      const result=await api<{success:boolean;answer:string;model?:string}>('/api/incidents/copilot/ask',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({question:q,incident_number:id||null,history:messages.slice(-8).map(m=>({...m,content:m.content.slice(0,4000)}))})
      })
      if (!result.success || !result.answer) throw new Error(result.answer||'AI service returned no answer.')
      setMessages(prev=>[...prev,{role:'assistant',content:result.answer}])
    } catch(e) {
      setChatError(errorMessage(e));setQuestion(q);setMessages(prev=>prev.slice(0,-1))
    } finally {setAsking(false)}
  }
  return <div className="ops-page sx-copilot">
    <Panel title="Ask SentinelX AI" subtitle="Ask about security issues, recent events, incident risks, and recommended investigation steps." actions={<button className="ops-button" disabled={asking||busy||!messages.length} onClick={()=>{setMessages([]);setChatError('')}}>Clear conversation</button>}>
      <div className="ops-actions"><label>Security context <select aria-label="Select incident" disabled={busy||asking} value={id} onChange={e=>{setId(e.target.value);setAnalysis('');setError('');setMessages([]);setChatError('')}}><option value="">All recent activity</option>{incidents.map(i=><option key={i.incident_number} value={i.incident_number}>{i.incident_number} · {pretty(i.threat_type)}</option>)}</select></label></div>
      {selected&&<div className="ops-detail-line"><Badge value={selected.severity}/><span>Risk {selected.risk_score}/100</span><span>{selected.description}</span></div>}
      {id&&!selected&&<Notice>Selected incident is not in the loaded list. Choose all recent activity or another incident.</Notice>}
      <div className="ops-chat-thread" aria-live="polite">
        {!messages.length&&<div className="ops-chat-empty"><strong>How can I help with your security investigation?</strong><div className="ops-actions">{prompts.map(p=><button key={p} className="ops-button" disabled={asking||busy} onClick={()=>setQuestion(p)}>{p}</button>)}</div></div>}
        {messages.map((m,i)=><div key={i} className={'ops-chat-message '+m.role}><small>{m.role==='user'?'You':'SentinelX AI'}</small><div>{m.content}</div></div>)}
        {asking&&<p className="ops-muted" role="status">SentinelX AI is thinking…</p>}
      </div>
      {chatError&&<Notice error>{chatError}</Notice>}
      <form className="ops-chat-form" onSubmit={ask}>
        <textarea aria-label="Ask a security question" placeholder="Example: Why are these failed logins risky?" value={question} maxLength={1000} rows={3} onChange={e=>setQuestion(e.target.value)} disabled={asking||busy}/>
        <div className="ops-actions"><span className="ops-muted">{question.length}/1000</span><button className="ops-button primary" disabled={!question.trim()||asking||busy||Boolean(id&&!selected)} type="submit">{asking?'Thinking…':'Ask AI'}</button></div>
      </form>
      <p className="ops-muted">Uses your organization's incident metadata and event counts. AI suggestions require analyst review. Do not enter passwords or secrets. {import.meta.env.VITE_API_BASE_URL === '/' && 'Cloud mode sends limited security metadata and your question to Cloudflare AI. Do not submit identifiable details, credentials or private logs.'}</p>
    </Panel>
    <Panel title="Incident investigation" subtitle="Generate a structured threat summary, risk explanation, investigation steps, and recommended action.">
      {!incidents.length?<Empty>No incidents available to analyze.</Empty>:<div className="ops-actions"><button disabled={!selected||busy||asking} className="ops-button primary" onClick={()=>void run()}>{busy?'Analyzing…':'Run AI analysis'}</button>{!selected&&<span className="ops-muted">Select an incident above to enable analysis.</span>}</div>}
      {error&&<Notice error>{error}</Notice>}
      {analysis?<div className="ops-analysis">{analysis}</div>:<Empty>{busy?'Waiting for the AI service…':'Select an incident and run an analysis to see the result.'}</Empty>}
    </Panel>
  </div>
}
