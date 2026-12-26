export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL === '/' ? window.location.origin : (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/$/, '')
export const SESSION_EXPIRED = 'sentinelx:session-expired'
export type User = { username: string; email: string; role: string; organization_name?: string | null }
export type DashboardStats = {
  total_events: number; threats_detected: number; critical_threats: number;
  blocked_ips: number; critical_count: number; high_count: number; medium_count: number; low_count: number;
}
export type Activity = { time: string; count: number }
export type Incident = {
  incident_number: string; event_id?: string; threat_type: string; source_ip?: string | null;
  username?: string | null; severity: string; risk_score: number; status: string;
  description?: string | null; created_at: string; organization_name?: string | null;
}
export type SecurityEvent = {
  id: string; event_type: string; timestamp: string; username?: string | null;
  source_ip?: string | null; severity: string; risk_score: number; status: string;
  device?: string | null; location?: string | null; description?: string | null;
  organization_name?: string | null;
  ml_telemetry?: { anomaly: boolean; features: Record<string, number>; rule_detected: boolean } | null;
}
export function readSession(): { token: string; user: User } | null {
  try {
    const token = localStorage.getItem('sentinelx_access_token')
    const user = JSON.parse(localStorage.getItem('sentinelx_user') || 'null')
    return token && user?.username && user?.role ? { token, user } : null
  } catch { return null }
}
export async function authenticatedFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const token = localStorage.getItem('sentinelx_access_token')
  const headers = new Headers(init.headers)
  if (token) headers.set('Authorization', `Bearer ${token}`)
  const res = await fetch(input, { ...init, headers })
  if (res.status === 401 && token && localStorage.getItem('sentinelx_access_token') === token) {
    window.dispatchEvent(new Event(SESSION_EXPIRED))
  }
  return res
}
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await authenticatedFetch(API_BASE_URL + path, init)
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    const detail = data?.detail
    throw new Error(typeof detail === 'string' ? detail : detail?.message || `Request failed (HTTP ${res.status}).`)
  }
  if (data === null) throw new Error('The server returned an invalid response.')
  return data as T
}
export const errorMessage = (e: unknown) => e instanceof Error ? e.message : 'Request failed.'
export const pretty = (s?: string | null) => (s || 'Unknown').replaceAll('_', ' ')
export const dateLabel = (s?: string | null) => s ? new Date(s).toLocaleString() : '—'
export const canInvestigate = (role: string) => role === 'admin' || role === 'analyst'
export const organizationLabel = (user: User) => user.organization_name || (user.role === 'super_admin' ? 'All organizations' : 'Internal')
