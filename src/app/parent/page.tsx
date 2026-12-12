import { RoleDashboard } from '@/components/auth/role-dashboard'
import { requireRole } from '@/lib/supabase/roleAccess'

export const instant = false

export default async function ParentPage() {
  await requireRole(['parent_guardian'])

  return (
    <RoleDashboard
      description="Monitor the linked student’s approved trips, missed-bus requests and transport status."
      roleLabel="Parent or Guardian"
      title="Parent dashboard"
    />
  )
}
