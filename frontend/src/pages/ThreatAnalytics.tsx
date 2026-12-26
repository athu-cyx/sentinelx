import type { DashboardStats } from '../lib/api'

type ThreatAnalyticsProps = {
  dashboardStats: DashboardStats
}

export default function ThreatAnalytics({
  dashboardStats,
}: ThreatAnalyticsProps) {
  const severityItems = [
    ['Critical', dashboardStats.critical_count, 'critical'],
    ['High', dashboardStats.high_count, 'high'],
    ['Medium', dashboardStats.medium_count, 'medium'],
    ['Low', dashboardStats.low_count, 'low'],
  ]

  const totalSeverity =
    dashboardStats.critical_count +
    dashboardStats.high_count +
    dashboardStats.medium_count +
    dashboardStats.low_count

  return (
    <section className="panel sx-analytics" style={{ marginTop: 24, padding: 24 }}>
      <div className="panel-header">
        <div>
          <h3>Threat Analytics</h3>
          <span>
            Security posture and threat distribution from SentinelX detection data
          </span>
        </div>
        <strong style={{ fontSize: 13, opacity: 0.7 }}>RECORDED DATA</strong>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(160px, 100%), 1fr))',
          gap: 12,
          marginBottom: 18,
        }}
      >
        {[
          ['Security Events', dashboardStats.total_events, 'Total events processed'],
          ['Threats Detected', dashboardStats.threats_detected, 'Detected by security engine'],
          ['High Risk', dashboardStats.high_count, 'High severity threats'],
          ['Critical', dashboardStats.critical_count, 'Critical severity threats'],
        ].map(([label, value, description]) => (
          <div
            key={String(label)}
            style={{
              padding: 16,
              border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: 10,
              background: 'rgba(255,255,255,0.02)',
            }}
          >
            <span style={{ fontSize: 11, opacity: 0.55 }}>
              {String(label).toUpperCase()}
            </span>
            <strong style={{ display: 'block', fontSize: 26, marginTop: 7 }}>
              {value}
            </strong>
            <span style={{ fontSize: 11, opacity: 0.55 }}>
              {String(description)}
            </span>
          </div>
        ))}
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(260px, 100%), 1fr))',
          gap: 18,
        }}
      >
        <div style={{ padding: 18, border: '1px solid rgba(255,255,255,0.08)', borderRadius: 10 }}>
          <strong>Severity Distribution</strong>
          <p style={{ fontSize: 12, opacity: 0.55 }}>
            Current security event severity breakdown
          </p>

          {severityItems.map(([label, value, severity]) => {
            const percentage =
              totalSeverity > 0
                ? Math.round((Number(value) / totalSeverity) * 100)
                : 0

            return (
              <div key={String(label)} style={{ marginBottom: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 13 }}>
                  <span>{String(label)}</span>
                  <strong>{value} ({percentage}%)</strong>
                </div>
                <div style={{ height: 8, borderRadius: 99, background: 'rgba(255,255,255,0.07)', overflow: 'hidden' }}>
                  <div
                    className={`analytics-bar ${severity}`}
                    style={{ width: `${percentage}%`, height: '100%', borderRadius: 99 }}
                  />
                </div>
              </div>
            )
          })}
        </div>

        <div style={{ padding: 18, border: '1px solid rgba(255,255,255,0.08)', borderRadius: 10 }}>
          <strong>Detection Summary</strong>
          <div style={{ marginTop: 18 }}>
            <SummaryRow
              label="Detection Rate"
              value={`${dashboardStats.total_events > 0 ? Math.round((dashboardStats.threats_detected / dashboardStats.total_events) * 100) : 0}%`}
            />
            <SummaryRow label="High-risk source IPs" value={dashboardStats.blocked_ips} />
            <SummaryRow
              label="High + Critical"
              value={dashboardStats.high_count + dashboardStats.critical_count}
            />
            <SummaryRow label="Low severity events" value={dashboardStats.low_count} />
          </div>
        </div>
      </div>
    </section>
  )
}

function SummaryRow({ label, value }: { label: string; value: string | number }) {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        padding: '11px 0',
        borderBottom: '1px solid rgba(255,255,255,0.06)',
      }}
    >
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}
