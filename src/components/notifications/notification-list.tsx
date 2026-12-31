import { OperationForm } from '@/components/ui/operation-form'
import { markNotificationReadAction } from '@/app/actions/operations'
import type { NotificationItem } from '@/lib/supabase/operations'
import { formatDateTime } from '@/lib/formatters'
import { AppIcon } from '@/components/layout/app-icon'

function getNotificationDetails(data: Record<string, unknown>) {
  if (typeof data.studentName === 'string' && typeof data.routeName === 'string') {
    const route = `${data.routeName} · ${data.originName ?? 'Origin unavailable'} to ${data.destinationName ?? 'Destination unavailable'}`
    const seats = `${data.availableSeats ?? 0} of ${data.totalSeats ?? 0} seats available`
    return `${data.studentName} · ${route} · ${seats}`
  }

  if (typeof data.routeName === 'string') {
    return `${data.routeName} · ${data.originName ?? 'Origin unavailable'} to ${data.destinationName ?? 'Destination unavailable'}`
  }

  return null
}

type NotificationListProps = {
  notifications: NotificationItem[]
  showHeader?: boolean
}

export function NotificationList({ notifications, showHeader = true }: NotificationListProps) {
  return (
    <section className="panel panel-pad">
      {showHeader && (
        <div className="panel-head">
          <div>
            <h2 className="panel-title">Notifications</h2>
            <p className="panel-sub">Updates relevant to this account.</p>
          </div>
        </div>
      )}
      <div className="timeline-list">
        {notifications.length ? notifications.map((notification) => (
          <article className="timeline-row notification-card" key={notification.id}>
            <span className="timeline-mark notification-icon" aria-hidden="true"><AppIcon name={notification.type.includes('incident') ? 'alert' : notification.type.includes('booking') ? 'ticket' : notification.type.includes('partnership') ? 'link' : 'bell'} size={15} /></span>
            <div className="timeline-copy">
              <div className="timeline-title">{notification.title}</div>
              <div className="timeline-desc">{notification.message}</div>
              {getNotificationDetails(notification.data) ? <div className="timeline-desc">Details: {getNotificationDetails(notification.data)}</div> : null}
              <div className="timeline-time timeline-time-spaced">{formatDateTime(notification.createdAt)}</div>
            </div>
            <div className="notification-actions">
              <span className="badge">{notification.readAt ? 'Read' : 'Unread'}</span>
              {!notification.readAt ? (
                <OperationForm action={markNotificationReadAction}>
                  <input name="notificationId" type="hidden" value={notification.id} />
                  <button aria-label="Mark notification as read" className="btn btn-quiet btn-small icon-only-button" title="Mark as read" type="submit"><AppIcon name="check" size={15} /></button>
                </OperationForm>
              ) : null}
            </div>
          </article>
        )) : (
          <div className="empty">
            <div className="empty-mark"><AppIcon name="bell" size={16} /></div>
            <h3>No notifications yet</h3>
            <p>Booking, approval, and trip alerts for this account will appear here.</p>
          </div>
        )}
      </div>
    </section>
  )
}
