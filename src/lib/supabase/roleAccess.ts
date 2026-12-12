import { redirect } from 'next/navigation'
import type { User } from '@supabase/supabase-js'

import { createClient } from './server'

export const userRoles = [
  'student',
  'parent_guardian',
  'operator',
  'driver',
  'college_admin',
  'partner_admin',
  'public_transport_admin',
  'super_admin',
] as const

export type UserRole = (typeof userRoles)[number]

export type UserProfile = {
  id: string
  role: UserRole
  full_name: string
  email: string | null
  is_active: boolean
}

type AccessState =
  | { status: 'active' }
  | { status: 'pending' }
  | { status: 'rejected' }
  | { status: 'inactive' }

const rolePaths: Record<UserRole, string> = {
  student: '/dashboard',
  parent_guardian: '/parent',
  operator: '/operator',
  driver: '/driver',
  college_admin: '/admin/college',
  partner_admin: '/admin/partner',
  public_transport_admin: '/admin/public-transport',
  super_admin: '/admin/system',
}

export function getRolePath(role: UserRole) {
  return rolePaths[role]
}

async function getAuthenticatedUser() {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getUser()

  return error ? null : data.user
}

export async function getUserProfile(userId: string) {
  const supabase = await createClient()
  const { data } = await supabase
    .from('users')
    .select('id, role, full_name, email, is_active')
    .eq('id', userId)
    .maybeSingle()

  return (data as UserProfile | null) ?? null
}

export async function getAccessState(user: User, profile: UserProfile): Promise<AccessState> {
  if (!profile.is_active) {
    return { status: 'inactive' }
  }

  const supabase = await createClient()

  if (profile.role === 'student') {
    const { data: student } = await supabase
      .from('students')
      .select('verification_status')
      .eq('user_id', user.id)
      .maybeSingle()

    if (student?.verification_status === 'verified') {
      return { status: 'active' }
    }

    return { status: student?.verification_status === 'rejected' ? 'rejected' : 'pending' }
  }

  if (profile.role === 'parent_guardian') {
    const { data: parent } = await supabase
      .from('parents')
      .select('id')
      .eq('user_id', user.id)
      .maybeSingle()

    return parent ? { status: 'active' } : { status: 'pending' }
  }

  if (profile.role === 'driver') {
    const { data: driver } = await supabase
      .from('drivers')
      .select('verification_status')
      .eq('user_id', user.id)
      .maybeSingle()

    if (driver?.verification_status === 'verified') {
      return { status: 'active' }
    }

    return { status: driver?.verification_status === 'rejected' ? 'rejected' : 'pending' }
  }

  return { status: 'active' }
}

export async function getAuthenticatedDestination() {
  const user = await getAuthenticatedUser()

  if (!user) {
    return null
  }

  const profile = await getUserProfile(user.id)

  if (!profile) {
    return '/unauthorized'
  }

  const access = await getAccessState(user, profile)

  if (access.status === 'pending' || access.status === 'rejected') {
    return profile.role === 'student' ? '/verification-pending' : '/account-pending'
  }

  if (access.status === 'inactive') {
    return '/account-pending?reason=inactive'
  }

  return getRolePath(profile.role)
}

export async function requireRole(allowedRoles: readonly UserRole[]) {
  const user = await getAuthenticatedUser()

  if (!user) {
    redirect('/login')
  }

  const profile = await getUserProfile(user.id)

  if (!profile || !allowedRoles.includes(profile.role)) {
    redirect('/unauthorized')
  }

  const access = await getAccessState(user, profile)

  if (access.status === 'pending' || access.status === 'rejected') {
    redirect(profile.role === 'student' ? '/verification-pending' : '/account-pending')
  }

  if (access.status === 'inactive') {
    redirect('/account-pending?reason=inactive')
  }

  return { user, profile }
}
