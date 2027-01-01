import type { SupabaseClient } from '@supabase/supabase-js'
import { relation } from '@/lib/supabase/operations'

export async function getStudents(db: SupabaseClient, collegeId: string) {
  if (!collegeId) return null
  const { data, error } = await db.from('students')
    .select('user_id, student_number, verification_status, created_at, users(full_name, email), colleges(name)')
    .eq('college_id', collegeId).order('created_at')
  if (error) return null
  return data.map((student) => {
    const user = relation<{ full_name: string; email: string }>(student.users)
    return {
      id: String(student.user_id), name: user?.full_name ?? 'Student',
      email: user?.email ?? 'Email unavailable', number: String(student.student_number ?? 'Unassigned'),
      college: relation<{ name: string }>(student.colleges)?.name ?? 'College',
      status: String(student.verification_status), created: String(student.created_at ?? ''),
    }
  })
}

export async function getAgreements(db: SupabaseClient, collegeId: string) {
  if (!collegeId) return null
  const [directory, agreements] = await Promise.all([
    db.from('colleges').select('id, name, verification_status').order('name'),
    db.from('college_partnerships').select('id, source_college_id, partner_college_id, status, requested_at, expires_at, allowed_route_ids')
      .order('requested_at', { ascending: false }),
  ])
  if (directory.error || agreements.error) return null
  const names = new Map(directory.data.map((row) => [row.id, String(row.name)]))
  const now = Date.now()
  const records = agreements.data.filter((row) => row.source_college_id === collegeId || row.partner_college_id === collegeId)
    .map((row) => {
      const outgoing = row.source_college_id === collegeId
      const peer = outgoing ? row.partner_college_id : row.source_college_id
      return {
        id: String(row.id), peer: String(peer), name: names.get(peer) ?? 'Partner college',
        campus: names.get(collegeId) ?? 'Your college', direction: outgoing ? 'Outgoing' : 'Incoming',
        expires: String(row.expires_at ?? ''),
        allowedRoutes: Array.isArray(row.allowed_route_ids) ? row.allowed_route_ids.map(String) as string[] : [],
        status: row.status === 'active' && row.expires_at && Date.parse(row.expires_at) <= now ? 'expired' : String(row.status),
        requested: String(row.requested_at ?? ''),
        pending: ['pending', 'requested'].includes(row.status),
      }
    })
  const partners = directory.data
    .filter((row) => row.id !== collegeId && row.verification_status === 'verified' &&
      !records.some((item) => item.peer === row.id && (item.pending || item.status === 'active')))
    .map((row) => ({ value: String(row.id), label: String(row.name) }))
  return { records, partners, collegeId }
}

export type Student = NonNullable<Awaited<ReturnType<typeof getStudents>>>[number]
export type Agreements = NonNullable<Awaited<ReturnType<typeof getAgreements>>>
export type Agreement = Agreements['records'][number]
