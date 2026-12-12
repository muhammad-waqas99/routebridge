import { RoleDashboard } from '@/components/auth/role-dashboard'
import { requireRole } from '@/lib/supabase/roleAccess'

export const instant = false

export default async function DriverPage() {
  await requireRole(['driver'])

  return (
    <RoleDashboard
      description="View the assigned trip, driver manifest, boarding status, drop-off status and active trip information."
      roleLabel="Driver"
      title="Driver dashboard"
    />
  )
}
