import type { ReactNode } from 'react'
export function MetricGrid({items}: {items: {label: string; value: ReactNode; detail?: string; tone?: string; icon?: ReactNode}[]}) {
  return <section className="ops-metrics">{items.map(i => <div className="ops-metric" key={i.label}>
    <span>{i.label}</span>{i.icon && <div className="sx-metric-icon" aria-hidden="true">{i.icon}</div>}<strong style={{color:i.tone}}>{i.value}</strong>{i.detail && <small>{i.detail}</small>}
  </div>)}</section>
}
export function Panel({title, subtitle, actions, children}: { title: string; subtitle?: string; actions?: ReactNode; children: ReactNode }) {
  return <section className="panel ops-panel"><div className="panel-header"><div><h3>{title}</h3>{subtitle && <span>{subtitle}</span>}</div>{actions}</div>{children}</section>
}
export function Badge({value}: {value?: string | null}) { const v = (value || 'unknown').toLowerCase(); return <span className={`ops-badge ${v.replace(/[^a-z_]/g,'')}`}>{v.replaceAll('_',' ')}</span> }
export function Notice({children, error = false}: {children: ReactNode; error?: boolean}) { return <div role={error ? 'alert' : 'status'} className={`ops-notice ${error ? 'error' : ''}`}>{children}</div> }
export function Empty({children}: {children: ReactNode}) { return <div className="ops-empty">{children}</div> }
export function Table({headings, children}: {headings: string[]; children: ReactNode}) { return <div className="ops-table-wrap"><table className="ops-table"><thead><tr>{headings.map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div> }
