import { RoleDashboard } from '@/components/auth/role-dashboard'
import { requireRole } from '@/lib/supabase/roleAccess'

export const instant = false

export default async function OperatorPage() {
  await requireRole(['operator'])

  return (
    <RoleDashboard
      description="Manage approved vehicles, drivers, routes, trips and seat capacity for the transport operation."
      roleLabel="Operator"
      title="Operator dashboard"
    />
  )
}
