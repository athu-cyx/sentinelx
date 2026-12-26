import { useState } from 'react'
import type { SecurityEvent } from '../lib/api'

export default function SecurityEvents({securityEvents}: {securityEvents: SecurityEvent[]}) {
  const [eventSearch, setEventSearch] = useState('')
  const [eventSeverity, setEventSeverity] = useState('all')
  const [eventType, setEventType] = useState('all')
  const [selectedEvent, setSelectedEvent] = useState<SecurityEvent | null>(null)

  const filteredSecurityEvents = securityEvents.filter((event) => {
    const search = eventSearch.trim().toLowerCase()

    const matchesSearch =
      !search ||
      String(event.event_type || '').toLowerCase().includes(search) ||
      String(event.username || '').toLowerCase().includes(search) ||
      String(event.source_ip || '').toLowerCase().includes(search) ||
      String(event.description || '').toLowerCase().includes(search)

    const matchesSeverity =
      eventSeverity === 'all' ||
      String(event.severity || '').toLowerCase() === eventSeverity

    const matchesType =
      eventType === 'all' ||
      String(event.event_type || '').toLowerCase() === eventType.toLowerCase()

    return matchesSearch && matchesSeverity && matchesType
  })

  const eventTypes = Array.from(
    new Set(
      securityEvents
        .map((event) => event.event_type)
        .filter(Boolean)
    )
  )

  return (
        <section
          id="security-events"
          className="panel sx-events"
          style={{ marginTop: '24px', scrollMarginTop: '24px' }}
        >
          <div className="panel-header">
            <div>
              <h3>Security Events</h3>
              <span>Latest 100 security events received and processed by SentinelX</span>
            </div>
            <strong style={{ fontSize: '13px', opacity: 0.7 }}>
              {filteredSecurityEvents.length} of {securityEvents.length} events
            </strong>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(150px, 100%), 1fr))',
              gap: '10px',
              marginBottom: '16px',
            }}
          >
            <input
              aria-label="Search events"
              value={eventSearch}
              onChange={(event) => setEventSearch(event.target.value)}
              placeholder="Search IP, username, event..."
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '10px 12px',
                borderRadius: '8px',
                border: '1px solid rgba(255,255,255,0.10)',
                background: 'var(--sx-inset)',
                color: 'inherit',
              }}
            />

            <select
                          aria-label="Severity filter"
              value={eventSeverity}
              onChange={(event) => setEventSeverity(event.target.value)}
              style={{
                padding: '10px 12px',
                borderRadius: '8px',
                border: '1px solid rgba(255,255,255,0.10)',
                background: 'var(--sx-inset)',
                color: 'inherit',
              }}
            >
              <option value="all">All Severity</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>

            <select
              aria-label="Event type filter"
              value={eventType}
              onChange={(event) => setEventType(event.target.value)}
              style={{
                padding: '10px 12px',
                borderRadius: '8px',
                border: '1px solid rgba(255,255,255,0.10)',
                background: 'var(--sx-inset)',
                color: 'inherit',
              }}
            >
              <option value="all">All Event Types</option>
              {eventTypes.map((type) => (
                <option key={type} value={type}>
                  {String(type).replaceAll('_', ' ')}
                </option>
              ))}
            </select>
          </div>

          {filteredSecurityEvents.length === 0 ? (
            <div style={{ padding: '32px', textAlign: 'center', opacity: 0.65 }}>
              No security events match the selected filters.
            </div>
          ) : (
            <div
              style={{
                overflowX: 'auto',
                border: '1px solid rgba(255,255,255,0.07)',
                borderRadius: '10px',
              }}
            >
              <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '850px' }}>
                <thead>
                  <tr>
                    {['Time', 'Event', 'Username', 'Source IP', 'Risk', 'Severity', 'Status'].map(
                      (heading) => (
                        <th
                          key={heading}
                          style={{
                            textAlign: 'left',
                            padding: '12px 14px',
                            fontSize: '11px',
                            textTransform: 'uppercase',
                            letterSpacing: '0.05em',
                            opacity: 0.55,
                            borderBottom: '1px solid rgba(255,255,255,0.07)',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {heading}
                        </th>
                      )
                    )}
                  </tr>
                </thead>

                <tbody>
                  {filteredSecurityEvents.map((event) => {
                    const severity = String(event.severity || 'low').toLowerCase()

                    return (
                      <tr
                        tabIndex={0}
                        onKeyDown={(e) => { if (e.key === 'Enter') setSelectedEvent(event) }}
                        key={event.id}
                        onClick={() => setSelectedEvent(event)}
                        style={{
                          cursor: 'pointer',
                          borderBottom: '1px solid rgba(255,255,255,0.05)',
                        }}
                      >
                        <td style={{ padding: '12px 14px', fontSize: '12px' }}>
                          {new Date(event.timestamp).toLocaleString()}
                        </td>

                        <td style={{ padding: '12px 14px', fontWeight: 600, whiteSpace: 'nowrap' }}>
                          {String(event.event_type || 'unknown').replaceAll('_', ' ')}
                        </td>

                        <td style={{ padding: '12px 14px' }}>
                          {event.username || '—'}
                        </td>

                        <td style={{ padding: '12px 14px' }}>
                          {event.source_ip || '—'}
                        </td>

                        <td style={{ padding: '12px 14px', fontWeight: 700 }}>
                          {event.risk_score ?? 0}
                        </td>

                        <td style={{ padding: '12px 14px' }}>
                          <span
                            className={`incident-severity ${severity}`}
                            style={{ display: 'inline-block' }}
                          >
                            {severity.toUpperCase()}
                          </span>
                        </td>

                        <td style={{ padding: '12px 14px' }}>
                          {String(event.status || 'new').toUpperCase()}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}

          {selectedEvent && (
            <div
              style={{
                marginTop: '16px',
                padding: '16px',
                borderRadius: '10px',
                border: '1px solid rgba(255,255,255,0.08)',
                background: 'rgba(255,255,255,0.02)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '12px',
                  marginBottom: '12px',
                }}
              >
                <div>
                  <strong>Event Details</strong>
                  <div style={{ fontSize: '12px', opacity: 0.55 }}>
                    {selectedEvent.id}
                  </div>
                </div>

                <button
                  className="view-all"
                  onClick={() => setSelectedEvent(null)}
                >
                  Close
                </button>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(min(150px, 100%), 1fr))',
                  gap: '12px',
                }}
              >
                {[
                  [
                    'Event Type',
                    String(selectedEvent.event_type || 'unknown').replaceAll('_', ' '),
                  ],
                  ['Username', selectedEvent.username || '—'],
                  ['Source IP', selectedEvent.source_ip || '—'],
                  ['Device', selectedEvent.device || '—'],
                  ['Location', selectedEvent.location || '—'],
                  ['Risk Score', `${selectedEvent.risk_score ?? 0}/100`],
                  ['Severity', String(selectedEvent.severity || 'low').toUpperCase()],
                  ['Status', String(selectedEvent.status || 'new').toUpperCase()],
                ].map(([label, value]) => (
                  <div key={label}>
                    <span style={{ fontSize: '11px', opacity: 0.55 }}>
                      {label.toUpperCase()}
                    </span>

                    <strong
                      style={{
                        display: 'block',
                        marginTop: '4px',
                      }}
                    >
                      {value}
                    </strong>
                  </div>
                ))}
              </div>

              <div style={{ marginTop: '14px' }}>
                <span style={{ fontSize: '11px', opacity: 0.55 }}>
                  DESCRIPTION
                </span>

                <p
                  style={{
                    marginTop: '5px',
                    lineHeight: 1.5,
                  }}
                >
                  {selectedEvent.description || 'No description available.'}
                </p>
              </div>
            </div>
          )}
        </section>
  )
}
