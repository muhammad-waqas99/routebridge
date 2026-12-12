import { RoleDashboard } from '@/components/auth/role-dashboard'
import { requireRole } from '@/lib/supabase/roleAccess'

export const instant = false

export default async function SuperAdminPage() {
  await requireRole(['super_admin'])

  return (
    <RoleDashboard
      description="Manage verified platform entities, controlled accounts, approvals, incidents and audit visibility."
      roleLabel="Super Admin"
      title="Super admin dashboard"
    />
  )
}
