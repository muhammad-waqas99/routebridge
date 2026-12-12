import type { SupabaseClient } from '@supabase/supabase-js'

export type NotificationItem = {
  id: string
  type: string
  title: string
  message: string
  readAt: string | null
  createdAt: string
}

export type IncidentItem = {
  id: string
  incidentType: string
  severity: string
  description: string
  status: string
  reportedByUserId: string
  tripId: string | null
  bookingId: string | null
  createdAt: string
}

export async function getNotifications(supabase: SupabaseClient, limit = 20) {
  const { data, error } = await supabase
    .from('notifications')
    .select('id, notification_type, title, message, read_at, created_at')
    .order('created_at', { ascending: false })
    .limit(limit)

  return {
    notifications: (data ?? []).map((row) => ({
      id: row.id,
      type: row.notification_type,
      title: row.title,
      message: row.message,
      readAt: row.read_at,
      createdAt: row.created_at,
    } satisfies NotificationItem)),
    error,
  }
}

export async function getIncidents(supabase: SupabaseClient, limit = 50) {
  const { data, error } = await supabase
    .from('incidents')
    .select('id, incident_type, severity, description, status, reported_by_user_id, trip_id, booking_id, created_at')
    .order('created_at', { ascending: false })
    .limit(limit)

  return {
    incidents: (data ?? []).map((row) => ({
      id: row.id,
      incidentType: row.incident_type,
      severity: row.severity,
      description: row.description,
      status: row.status,
      reportedByUserId: row.reported_by_user_id,
      tripId: row.trip_id,
      bookingId: row.booking_id,
      createdAt: row.created_at,
    } satisfies IncidentItem)),
    error,
  }
}

export async function getAnalytics(supabase: SupabaseClient) {
  const { data, error } = await supabase.rpc('get_routebridge_analytics')
  return { analytics: (data ?? null) as Record<string, number> | null, error }
}

export function relation<T>(value: T | T[] | null) {
  return Array.isArray(value) ? value[0] ?? null : value
}
