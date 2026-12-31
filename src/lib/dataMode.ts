export function isLocalDataMode() {
  const mode = process.env.ROUTEBRIDGE_DATA_MODE
  if (mode === 'supabase') {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
      throw new Error('Supabase mode requires a project URL and publishable key.')
    }
    return false
  }
  if (!mode && process.env.NODE_ENV !== 'production') return true
  if (mode !== 'local') throw new Error('Set ROUTEBRIDGE_DATA_MODE to supabase or local.')
  if (process.env.NODE_ENV === 'production' && (process.env.ROUTEBRIDGE_SESSION_SECRET?.trim().length ?? 0) < 32) {
    throw new Error('Local demo requires a private session secret of at least 32 characters.')
  }
  return true
}
