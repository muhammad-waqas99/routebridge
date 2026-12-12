import { RoleDashboard } from '@/components/auth/role-dashboard'
import { requireRole } from '@/lib/supabase/roleAccess'

export const instant = false

export default async function PartnerAdminPage() {
  await requireRole(['partner_admin'])

  return (
    <RoleDashboard
      description="Review partnership requests, partner route availability and approval status."
      roleLabel="Partner Admin"
      title="Partner admin dashboard"
    />
  )
}
