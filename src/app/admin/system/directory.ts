import type { SupabaseClient } from '@supabase/supabase-js'

export type DirectoryEntry = {
  id: string
  name: string
  detail: string
  group: string
  status: string
  affiliation?: string
  ownerId?: string
}

export type Directory = { label: string; entries: DirectoryEntry[] | null }[]

export async function getDirectory(db: SupabaseClient): Promise<Directory> {
  const [users, colleges, operators, partnerships] = await Promise.all([
    db.from('users').select('id, full_name, email, role, is_active, college_id').order('full_name'),
    db.from('colleges').select('id, name, code, verification_status').order('name'),
    db.from('operators').select('id, name, verification_status, owner_user_id').order('name'),
    db.from('college_partnerships').select('id, source_college_id, partner_college_id, status')
      .order('created_at', { ascending: false }),
  ])
  const campuses = new Map(colleges.data?.map((row) => [row.id, row.name]))
  const owners = new Map(users.data?.map((row) => [row.id, row.full_name]))
  const campus = (id: string) => campuses.get(id) ?? 'College unavailable'
  return [
    { label: 'Accounts', entries: users.data?.map((row) => ({
      id: row.id, name: row.full_name, detail: row.email, group: row.role, status: row.is_active ? 'active' : 'inactive',
      affiliation: row.college_id ? campus(row.college_id) : undefined,
    })) ?? null },
    { label: 'Colleges', entries: colleges.data?.map((row) => ({
      id: row.id, name: row.name, detail: row.code, group: row.verification_status, status: row.verification_status,
    })) ?? null },
    { label: 'Operators', entries: operators.data?.map((row) => ({
      id: row.id, name: row.name, detail: owners.get(row.owner_user_id) ?? 'Owner unavailable',
      ownerId: owners.has(row.owner_user_id) ? row.owner_user_id : undefined,
      group: row.verification_status, status: row.verification_status,
    })) ?? null },
    { label: 'Partnerships', entries: partnerships.data?.map((row) => ({
      id: row.id, name: campus(row.source_college_id), detail: campus(row.partner_college_id),
      group: row.status, status: row.status,
    })) ?? null },
  ]
}
