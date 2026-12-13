import { connection } from 'next/server'

import { reviewStudentVerification } from '@/app/actions/verification'
import { AppShell } from '@/components/layout/app-shell'
import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/supabase/roleAccess'

export const instant = false

export default async function VerificationPage() {
  await connection()
  const { user, profile } = await requireRole(['college_admin'])
  const supabase = await createClient()
  const { data: account } = await supabase.from('users').select('college_id').eq('id', user.id).maybeSingle()
  const { data: students } = account?.college_id ? await supabase.from('students').select('user_id, student_number, verification_status, users(full_name, email), colleges(name)').eq('college_id', account.college_id).order('created_at') : { data: [] }

  return <AppShell profile={profile} activePath="/admin/verification" title="Student verification" description="Review enrollment records before enabling transport access."><section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Verification queue</h2><p className="panel-sub">Only students from your college appear in this workspace.</p></div><span className="badge warning">{students?.filter((student) => student.verification_status === 'pending').length ?? 0} pending</span></div>{students?.length ? <div className="grid">{students.map((student) => { const studentUser = Array.isArray(student.users) ? student.users[0] : student.users; const college = Array.isArray(student.colleges) ? student.colleges[0] : student.colleges; return <article className="route-card" key={student.user_id}><div className="route-top"><div><h3 className="route-title">{studentUser?.full_name ?? 'Student'}</h3><p className="route-org">{studentUser?.email ?? 'Email unavailable'} · {college?.name ?? 'College'}</p><p className="route-org">Student number · {student.student_number}</p></div><span className={`badge ${student.verification_status === 'verified' ? 'success' : student.verification_status === 'rejected' ? 'danger' : 'warning'}`}>{student.verification_status}</span></div>{student.verification_status === 'pending' ? <div className="actions"><form action={reviewStudentVerification}><input name="studentUserId" type="hidden" value={student.user_id} /><input name="status" type="hidden" value="verified" /><button className="btn btn-primary btn-small" type="submit">Approve</button></form><form action={reviewStudentVerification}><input name="studentUserId" type="hidden" value={student.user_id} /><input name="status" type="hidden" value="rejected" /><button className="btn btn-danger btn-small" type="submit">Reject</button></form></div> : null}</article> })}</div> : <div className="empty"><h3>No students in the queue</h3><p>New student signup records appear after account creation.</p></div>}</section></AppShell>
}
