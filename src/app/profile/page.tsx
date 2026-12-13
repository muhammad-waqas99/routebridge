import { connection } from 'next/server'

import { AppShell } from '@/components/layout/app-shell'
import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/supabase/roleAccess'

export const instant = false

export default async function ProfilePage() {
  await connection()
  const { profile } = await requireRole(['student'])
  const supabase = await createClient()
  const { data: student } = await supabase.from('students').select('student_number, verification_status, colleges(name, code)').eq('user_id', profile.id).maybeSingle()
  const college = Array.isArray(student?.colleges) ? student.colleges[0] : student?.colleges

  return <AppShell profile={profile} activePath="/profile" title="Profile" description="Your verified identity and college transport access details."><section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Account details</h2><p className="panel-sub">Keep this information aligned with your college record.</p></div><span className="badge success">{student?.verification_status ?? 'pending'}</span></div><div className="grid two"><div><div className="keyval"><span>Name</span><b>{profile.full_name}</b></div><div className="keyval"><span>Email</span><b>{profile.email ?? 'Email unavailable'}</b></div><div className="keyval"><span>Role</span><b>Student</b></div></div><div><div className="keyval"><span>Student number</span><b>{student?.student_number ?? 'Not available'}</b></div><div className="keyval"><span>College</span><b>{college?.name ?? 'Not linked'}</b></div><div className="keyval"><span>College code</span><b>{college?.code ?? 'Not available'}</b></div></div></div></section></AppShell>
}
