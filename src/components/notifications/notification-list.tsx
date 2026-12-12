import { markNotificationReadAction } from '@/app/actions/operations'
import type { NotificationItem } from '@/lib/supabase/operations'

export function NotificationList({ notifications }: { notifications: NotificationItem[] }) {
  return (
    <section className="mt-6 border border-slate-200 bg-white p-6">
      <h2 className="text-xl font-semibold text-slate-900">Notifications</h2>
      <div className="mt-4 space-y-3">
        {notifications.length ? notifications.map((notification) => (
          <article className="border border-slate-200 p-4" key={notification.id}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-medium text-slate-900">{notification.title}</h3>
                <p className="mt-1 text-sm text-slate-600">{notification.message}</p>
              </div>
              <span className="text-xs uppercase tracking-wide text-slate-500">{notification.readAt ? 'Read' : 'Unread'}</span>
            </div>
            {!notification.readAt ? (
              <form action={markNotificationReadAction} className="mt-3">
                <input name="notificationId" type="hidden" value={notification.id} />
                <button className="text-sm font-medium text-slate-900 underline" type="submit">Mark as read</button>
              </form>
            ) : null}
          </article>
        )) : <p className="border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">No notifications yet.</p>}
      </div>
    </section>
  )
}
