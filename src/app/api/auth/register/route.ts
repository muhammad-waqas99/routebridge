import { NextResponse } from 'next/server'
import { z } from 'zod'

import { consumeRateLimit, extractClientIp } from '@/lib/security/rateLimit'
import { createClient } from '@/lib/supabase/server'
import { createStudentProfile } from '@/lib/supabase/studentProfile'

const signupSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name.'),
  email: z.string().trim().toLowerCase().email('Enter a valid email address.'),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
  collegeId: z
    .string()
    .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, 'Select a verified college.'),
  studentNumber: z.string().trim().min(3, 'Enter your student number.').max(50),
})

const NO_STORE = { 'Cache-Control': 'no-store' }

export async function POST(request: Request) {
  const clientIp = extractClientIp(request.headers)
  const ipLimit = consumeRateLimit('auth:register:ip', clientIp, 10, 10 * 60_000)
  if (!ipLimit.allowed) {
    return NextResponse.json(
      { message: 'Too many registration attempts. Please wait a few minutes before trying again.' },
      { status: 429, headers: { ...NO_STORE, 'Retry-After': String(ipLimit.retryAfterSeconds) } },
    )
  }

  let payload: unknown
  try {
    payload = await request.json()
  } catch {
    return NextResponse.json({ message: 'Complete every signup field to continue.' }, { status: 400, headers: NO_STORE })
  }

  const parsed = signupSchema.safeParse(payload)
  if (!parsed.success) {
    const fieldErrors = parsed.error.flatten().fieldErrors
    return NextResponse.json(
      {
        fieldErrors: {
          fullName: fieldErrors.fullName?.[0],
          email: fieldErrors.email?.[0],
          password: fieldErrors.password?.[0],
          collegeId: fieldErrors.collegeId?.[0],
          studentNumber: fieldErrors.studentNumber?.[0],
        },
      },
      { status: 400, headers: NO_STORE },
    )
  }

  const supabase = await createClient()
  const { data: college } = await supabase
    .from('colleges')
    .select('id')
    .eq('id', parsed.data.collegeId)
    .eq('verification_status', 'verified')
    .maybeSingle()

  if (!college) {
    return NextResponse.json(
      { fieldErrors: { collegeId: 'Select a verified college.' }, message: 'Select a verified college.' },
      { status: 400, headers: NO_STORE },
    )
  }

  const { data: existingStudent } = await supabase
    .from('students')
    .select('user_id')
    .eq('college_id', parsed.data.collegeId)
    .eq('student_number', parsed.data.studentNumber)
    .maybeSingle()

  if (existingStudent) {
    return NextResponse.json(
      {
        fieldErrors: { studentNumber: 'This student number is already registered for the selected college.' },
        message: 'This student number is already registered for the selected college.',
      },
      { status: 409, headers: NO_STORE },
    )
  }

  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: {
        fullName: parsed.data.fullName,
        collegeId: parsed.data.collegeId,
        studentNumber: parsed.data.studentNumber,
      },
    },
  })

  if (error || !data.user) {
    const isStudentNumberConflict = error?.message?.toLowerCase().includes('student number')
    return NextResponse.json(
      isStudentNumberConflict
        ? {
            fieldErrors: { studentNumber: 'This student number is already registered for the selected college.' },
            message: 'This student number is already registered for the selected college.',
          }
        : { message: 'We could not create your account. Try another email address.' },
      { status: isStudentNumberConflict ? 409 : 400, headers: NO_STORE },
    )
  }

  if (data.session) {
    const profileError = await createStudentProfile(supabase, data.user, parsed.data)
    if (profileError) {
      return NextResponse.json({ message: profileError }, { status: 400, headers: NO_STORE })
    }

    return NextResponse.json(
      { redirectTo: '/verification-pending' },
      { headers: NO_STORE },
    )
  }

  return NextResponse.json(
    { message: 'Account created. Confirm your email, then sign in to continue verification.' },
    { headers: NO_STORE },
  )
}
