export function isLocalDataMode() {
  return process.env.ROUTEBRIDGE_DATA_MODE !== 'supabase'
}
