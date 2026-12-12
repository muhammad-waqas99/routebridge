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
  await requireRole(['college_admin'])

  const result = verificationSchema.safeParse({
    studentUserId: formData.get('studentUserId'),
    status: formData.get('status'),
  })

  if (!result.success) {
    return
  }

  const supabase = await createClient()
  await supabase
    .from('students')
    .update({ verification_status: result.data.status })
    .eq('user_id', result.data.studentUserId)

  revalidatePath('/admin/college')
}
