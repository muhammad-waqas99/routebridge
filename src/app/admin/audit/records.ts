import type { SupabaseClient } from '@supabase/supabase-js'

export type AuditEvent = {
  id: string
  actorId: string | null
  actor: string
  email: string | null
  action: string
  entity: string
  record: string | null
  time: string
}

export async function getAudit(db: SupabaseClient, limit = 100): Promise<AuditEvent[] | null> {
  const logs = await db.from('audit_logs').select('id, actor_id, action, entity_type, entity_id, created_at')
    .order('created_at', { ascending: false }).limit(limit)
  if (logs.error) return null
  const ids = [...new Set(logs.data.map((row) => row.actor_id).filter(Boolean))]
  const users = ids.length ? await db.from('users').select('id, full_name, email').in('id', ids) : null
  const actors = new Map(users?.data?.map((row) => [row.id, row]))
  return logs.data.map((row) => {
    const user = actors.get(row.actor_id)
    return {
      id: row.id, actorId: row.actor_id, actor: user?.full_name ?? (row.actor_id ? 'Unknown account' : 'System'),
      email: user?.email ?? null, action: row.action.replaceAll('_', ' '), entity: row.entity_type.replaceAll('_', ' '),
      record: row.entity_id, time: row.created_at,
    }
  })
}
