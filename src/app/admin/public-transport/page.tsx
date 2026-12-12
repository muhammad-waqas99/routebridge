import { RoleDashboard } from '@/components/auth/role-dashboard'
import { requireRole } from '@/lib/supabase/roleAccess'

export const instant = false

export default async function PublicTransportAdminPage() {
  await requireRole(['public_transport_admin'])

  return (
    <RoleDashboard
      description="Maintain verified public transport route and stop information used as a fallback option."
      roleLabel="Public Transport Admin"
      title="Public transport admin dashboard"
    />
  )
}
