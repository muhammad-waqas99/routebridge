import { connection } from 'next/server'

import { AppShell } from '@/components/layout/app-shell'
import { NotificationList } from '@/components/notifications/notification-list'
import { getNotifications } from '@/lib/supabase/operations'
import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/supabase/roleAccess'

export const instant = false

export default async function NotificationsPage() {
  await connection()
  const { profile } = await requireRole(['student', 'parent_guardian', 'operator', 'driver', 'college_admin', 'partner_admin', 'public_transport_admin', 'super_admin'])
  const notificationsResult = await getNotifications(await createClient())

  return <AppShell profile={profile} activePath="/notifications" title="Notifications" description="Role-relevant updates for approvals, trips, incidents and transport changes."><NotificationList showHeader={false} notifications={notificationsResult.notifications} /></AppShell>
}
