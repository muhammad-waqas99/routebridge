import { redirect } from 'next/navigation'

import { createClient } from './server'

export async function getCurrentUser() {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getUser()

  if (error) {
    return null
  }

  return data.user
}

export async function requireCurrentUser() {
  const user = await getCurrentUser()

  if (!user) {
    redirect('/login')
  }

  return user
}
