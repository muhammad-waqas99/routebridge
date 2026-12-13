'use server'

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { z } from 'zod'

import { consumeRateLimit, extractClientIp, resetRateLimit } from '@/lib/security/rateLimit'
import { createClient } from '@/lib/supabase/server'
import { getAuthenticatedDestination } from '@/lib/supabase/roleAccess'
import { createStudentProfile, getStudentMetadata } from '@/lib/supabase/studentProfile'

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.'),
})

export type LoginState = {
  message?: string
  fieldErrors?: {
    email?: string
    password?: string
  }
}

export type SignupState = {
  message?: string
  fieldErrors?: {
    fullName?: string
    email?: string
    password?: string
    collegeId?: string
    studentNumber?: string
  }
}

const signupSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name.'),
  email: z.string().trim().toLowerCase().email('Enter a valid email address.'),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
  collegeId: z
    .string()
    .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, 'Select a verified college.'),
  studentNumber: z.string().trim().min(3, 'Enter your student number.').max(50),
})

export async function login(
  _previousState: LoginState | undefined,
  formData: FormData,
): Promise<LoginState | undefined> {
  const clientIp = extractClientIp(await headers())
  const ipLimit = consumeRateLimit('auth:login:ip', clientIp, 20, 5 * 60_000)
  if (!ipLimit.allowed) {
    return { message: 'Too many sign-in attempts. Please wait a few minutes and try again.' }
  }

  const result = loginSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  })

  if (!result.success) {
    const fieldErrors = result.error.flatten().fieldErrors

    return {
      fieldErrors: {
        email: fieldErrors.email?.[0],
        password: fieldErrors.password?.[0],
      },
    }
  }

  const emailLimit = consumeRateLimit('auth:login:email', result.data.email, 8, 5 * 60_000)
  if (!emailLimit.allowed) {
    return { message: 'Too many sign-in attempts for this account. Please wait a few minutes and try again.' }
  }

  const supabase = await createClient()
  const { data, error } = await supabase.auth.signInWithPassword(result.data)

  if (error) {
    return { message: 'Email or password is incorrect.' }
  }

  resetRateLimit('auth:login:email', result.data.email)

  const metadata = getStudentMetadata(data.user)

  if (metadata) {
    const profileError = await createStudentProfile(supabase, data.user, metadata)

    if (profileError) {
      await supabase.auth.signOut()
      return { message: profileError }
    }

    const destination = await getAuthenticatedDestination()
    redirect(destination ?? '/unauthorized')
  }

  const destination = await getAuthenticatedDestination()
  redirect(destination ?? '/unauthorized')
}

export async function signup(
  _previousState: SignupState | undefined,
  formData: FormData,
): Promise<SignupState | undefined> {
  const clientIp = extractClientIp(await headers())
  const ipLimit = consumeRateLimit('auth:register:ip', clientIp, 10, 10 * 60_000)
  if (!ipLimit.allowed) {
    return { message: 'Too many registration attempts. Please wait a few minutes before trying again.' }
  }

  const result = signupSchema.safeParse({
    fullName: formData.get('fullName'),
    email: formData.get('email'),
    password: formData.get('password'),
    collegeId: formData.get('collegeId'),
    studentNumber: formData.get('studentNumber'),
  })

  if (!result.success) {
    const fieldErrors = result.error.flatten().fieldErrors

    return {
      fieldErrors: {
        fullName: fieldErrors.fullName?.[0],
        email: fieldErrors.email?.[0],
        password: fieldErrors.password?.[0],
        collegeId: fieldErrors.collegeId?.[0],
        studentNumber: fieldErrors.studentNumber?.[0],
      },
    }
  }

  const supabase = await createClient()
  const { data: college } = await supabase
    .from('colleges')
    .select('id')
    .eq('id', result.data.collegeId)
    .eq('verification_status', 'verified')
    .maybeSingle()

  if (!college) {
    return { message: 'Select a verified college.' }
  }

  const { data: existingStudent } = await supabase
    .from('students')
    .select('user_id')
    .eq('college_id', result.data.collegeId)
    .eq('student_number', result.data.studentNumber)
    .maybeSingle()

  if (existingStudent) {
    return { message: 'This student number is already registered for the selected college.' }
  }

  const { data, error } = await supabase.auth.signUp({
    email: result.data.email,
    password: result.data.password,
    options: {
      data: {
        fullName: result.data.fullName,
        collegeId: result.data.collegeId,
        studentNumber: result.data.studentNumber,
      },
    },
  })

  if (error || !data.user) {
    return {
      message: error?.message?.toLowerCase().includes('student number')
        ? 'This student number is already registered for the selected college.'
        : 'We could not create your account. Try another email address.',
    }
  }

  if (data.session) {
    const profileError = await createStudentProfile(supabase, data.user, result.data)

    if (profileError) {
      return { message: profileError }
    }

    redirect('/verification-pending')
  }

  return {
    message: 'Account created. Confirm your email, then sign in to continue verification.',
  }
}

export async function logout() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/login')
}
