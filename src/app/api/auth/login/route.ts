import { NextResponse } from 'next/server'
import { z } from 'zod'

import { consumeRateLimit, extractClientIp, resetRateLimit } from '@/lib/security/rateLimit'
import { createClient } from '@/lib/supabase/server'
import { getAuthenticatedDestination } from '@/lib/supabase/roleAccess'
import { createStudentProfile, getStudentMetadata } from '@/lib/supabase/studentProfile'

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.'),
})

const NO_STORE = { 'Cache-Control': 'no-store' }

export async function POST(request: Request) {
  const clientIp = extractClientIp(request.headers)
  const ipLimit = consumeRateLimit('auth:login:ip', clientIp, 20, 5 * 60_000)
  if (!ipLimit.allowed) {
    return NextResponse.json(
      { message: 'Too many sign-in attempts. Please wait a few minutes and try again.' },
      { status: 429, headers: { ...NO_STORE, 'Retry-After': String(ipLimit.retryAfterSeconds) } },
    )
  }

  let payload: unknown
  try {
    payload = await request.json()
  } catch {
    return NextResponse.json({ message: 'Enter your email and password.' }, { status: 400, headers: NO_STORE })
  }

  const parsed = loginSchema.safeParse(payload)
  if (!parsed.success) {
    const fieldErrors = parsed.error.flatten().fieldErrors
    return NextResponse.json(
      {
        fieldErrors: {
          email: fieldErrors.email?.[0],
          password: fieldErrors.password?.[0],
        },
      },
      { status: 400, headers: NO_STORE },
    )
  }

  const emailLimit = consumeRateLimit('auth:login:email', parsed.data.email, 8, 5 * 60_000)
  if (!emailLimit.allowed) {
    return NextResponse.json(
      { message: 'Too many sign-in attempts for this account. Please wait a few minutes and try again.' },
      { status: 429, headers: { ...NO_STORE, 'Retry-After': String(emailLimit.retryAfterSeconds) } },
    )
  }

  const supabase = await createClient()
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data)

  if (error || !data.user) {
    return NextResponse.json({ message: 'Email or password is incorrect.' }, { status: 401, headers: NO_STORE })
  }

  resetRateLimit('auth:login:email', parsed.data.email)

  const metadata = getStudentMetadata(data.user)
  if (metadata) {
    const profileError = await createStudentProfile(supabase, data.user, metadata)
    if (profileError) {
      await supabase.auth.signOut()
      return NextResponse.json({ message: profileError }, { status: 400, headers: NO_STORE })
    }
  }

  const destination = (await getAuthenticatedDestination()) ?? '/unauthorized'
  return NextResponse.json(
    { redirectTo: destination },
    { headers: NO_STORE },
  )
}
