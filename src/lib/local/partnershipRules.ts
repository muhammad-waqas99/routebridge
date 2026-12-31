interface Partnership {
  status?: string
  source_college_id?: string
  partner_college_id?: string
  expires_at?: string | null
  allowed_route_ids?: string[] | null
}

export function allowsPartnerRoute(
  item: Partnership,
  sourceId: string,
  partnerId: string,
  routeId: string,
  now = Date.now(),
) {
  if (!sourceId || !partnerId || !routeId || item.status !== 'active') return false
  if (item.source_college_id !== sourceId || item.partner_college_id !== partnerId) return false
  if (item.expires_at && !(Date.parse(item.expires_at) > now)) return false
  const routes = item.allowed_route_ids
  return routes == null || (Array.isArray(routes) && (!routes.length || routes.includes(routeId)))
}

const statuses = { approve: 'active', reject: 'rejected', suspend: 'suspended', expire: 'expired' }

export function partnershipStatus(decision: unknown) {
  return typeof decision === 'string' && Object.hasOwn(statuses, decision)
    ? statuses[decision as keyof typeof statuses] : null
}
