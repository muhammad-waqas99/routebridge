'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { requireRole } from '@/lib/supabase/roleAccess'
import { createClient } from '@/lib/supabase/server'

const verificationSchema = z.object({
  studentUserId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i),
  status: z.enum(['verified', 'rejected']),
})

export async function reviewStudentVerification(formData: FormData) {
  const { user } = await requireRole(['college_admin'])

  const result = verificationSchema.safeParse({
    studentUserId: formData.get('studentUserId'),
    status: formData.get('status'),
  })

  if (!result.success) {
    return
  }

  const supabase = await createClient()
  const [{ data: adminAccount }, { data: student }] = await Promise.all([
    supabase.from('users').select('college_id').eq('id', user.id).maybeSingle(),
    supabase.from('students').select('college_id').eq('user_id', result.data.studentUserId).maybeSingle(),
  ])

  if (!adminAccount?.college_id || !student || student.college_id !== adminAccount.college_id) {
    return
  }

  const { error } = await supabase
    .from('students')
    .update({ verification_status: result.data.status })
    .eq('user_id', result.data.studentUserId)

  if (!error) {
    await supabase.rpc('notify_user', {
      recipient_id: result.data.studentUserId,
      notification_kind: `student_verification_${result.data.status}`,
      notification_title: `Student verification ${result.data.status}`,
      notification_message: result.data.status === 'verified'
        ? 'Your RouteBridge student account has been verified.'
        : 'Your RouteBridge student verification needs attention.',
      notification_data: { studentUserId: result.data.studentUserId },
    })
    await supabase.rpc('write_audit_log', {
      action_name: `student_${result.data.status}`,
      entity_name: 'student',
      entity_identifier: result.data.studentUserId,
      metadata_value: {},
    })
  }

  revalidatePath('/admin/college')
  revalidatePath('/admin/verification')
  revalidatePath('/login')
}
