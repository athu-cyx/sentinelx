import { useEffect, useState, useCallback, useRef } from 'react'
import { api, errorMessage } from './api'
import type { Activity, DashboardStats, Incident, SecurityEvent } from './api'

type Result = { stats: DashboardStats | null; activity: Activity[]; incidents: Incident[]; events: SecurityEvent[] }
const initial: Result = { stats: null, activity: [], incidents: [], events: [] }
export function useOperations(autoRefresh: boolean) {
  const [data, setData] = useState<Result>(initial)
  const [errors, setErrors] = useState<Partial<Record<keyof Result, string>>>({})
  const [loading, setLoading] = useState(true)
  const [lastSync, setLastSync] = useState<Date | null>(null)
  const active = useRef<AbortController | null>(null)
  const refresh = useCallback(async () => {
    active.current?.abort()
    const controller = new AbortController()
    active.current = controller
    setLoading(true)
    const init = { signal: controller.signal }
    const results = await Promise.allSettled([
      api<DashboardStats>('/api/dashboard/stats', init),
      api<{activity: Activity[]}>('/api/dashboard/activity', init),
      api<{incidents: Incident[]}>('/api/incidents/', init),
      api<{events: SecurityEvent[]}>('/api/events/', init),
    ] as const)
    if (controller.signal.aborted) return
    const [s, a, i, e] = results
    setData(old => ({
      stats: s.status === 'fulfilled' ? s.value : old.stats,
      activity: a.status === 'fulfilled' ? a.value.activity : old.activity,
      incidents: i.status === 'fulfilled' ? i.value.incidents : old.incidents,
      events: e.status === 'fulfilled' ? e.value.events : old.events,
    }))
    const next: Partial<Record<keyof Result, string>> = {}
    const keys = ['stats', 'activity', 'incidents', 'events'] as const
    results.forEach((r, index) => { if (r.status === 'rejected') next[keys[index]] = errorMessage(r.reason) })
    setErrors(next)
    if (results.every(r => r.status === 'fulfilled')) setLastSync(new Date())
    setLoading(false)
  }, [])
  useEffect(() => {
    void refresh()
    const timer = autoRefresh ? window.setInterval(() => void refresh(), 30000) : undefined
    return () => { active.current?.abort(); window.clearInterval(timer) }
  }, [refresh, autoRefresh])
  const updateIncident = (id: string, status: string) => setData(old => ({ ...old, incidents: old.incidents.map(i => i.incident_number === id ? { ...i, status } : i) }))
  return { ...data, errors, refresh, loading, lastSync, updateIncident }
}
