import type { SupabaseClient, User } from '@supabase/supabase-js'
import { z } from 'zod'

const studentMetadataSchema = z.object({
  fullName: z.string().min(2),
  collegeId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i),
  studentNumber: z.string().min(3).max(50),
})

type StudentProfileInput = z.infer<typeof studentMetadataSchema>

export function getStudentMetadata(user: User) {
  const result = studentMetadataSchema.safeParse(user.user_metadata)
  return result.success ? result.data : null
}

export async function createStudentProfile(
  supabase: SupabaseClient,
  user: User,
  input: StudentProfileInput,
) {
  const { data: existingStudent } = await supabase
    .from('students')
    .select('user_id')
    .eq('college_id', input.collegeId)
    .eq('student_number', input.studentNumber)
    .maybeSingle()

  if (existingStudent?.user_id === user.id) {
    return null
  }

  if (existingStudent) {
    return 'This student number is already registered for the selected college.'
  }

  const { error: userError } = await supabase.from('users').upsert(
    {
      id: user.id,
      role: 'student',
      full_name: input.fullName,
      email: user.email,
    },
    { onConflict: 'id' },
  )

  if (userError) {
    return 'We could not create your student profile.'
  }

  const { error: studentError } = await supabase.from('students').upsert(
    {
      user_id: user.id,
      college_id: input.collegeId,
      student_number: input.studentNumber,
      verification_status: 'pending',
    },
    { onConflict: 'user_id' },
  )

  if (studentError) {
    return 'We could not save your student information.'
  }

  return null
}
