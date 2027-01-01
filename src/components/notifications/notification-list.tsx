import { Disclosure } from '@/components/ui/disclosure'
import { RecordList } from '@/components/layout/record-list'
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
  preview?: boolean
}

export function NotificationList({
  notifications,
  showHeader = true,
  preview = false,
}: NotificationListProps) {
  return (
    <section className={preview ? 'inbox-preview' : 'panel panel-pad'}>
      {showHeader && (
        <div className="panel-head">
          <div>
            <h2 className="panel-title">Notifications</h2>
            <p className="panel-sub">Updates relevant to this account.</p>
          </div>
        </div>
      )}
      {!preview && !showHeader && (
        <div className="inbox-stats">
          <h2>Inbox</h2>
          <span>{notifications.filter((notice) => !notice.readAt).length} unread</span>
        </div>
      )}
      <div className="timeline-list">
        {notifications.length ? (
          <RecordList
            label="notifications"
            pageSize={showHeader || preview ? 3 : 10}
            entries={notifications.map((notification) => ({
              id: notification.id,
              group: notification.readAt ? 'Read' : 'Unread',
              keywords: [
                notification.title,
                notification.message,
                getNotificationDetails(notification.data),
              ].join(' '),
              content: (
                <article className="timeline-row notification-card" data-unread={!notification.readAt}>
                  <span className="timeline-mark notification-icon" aria-hidden="true">
                    <AppIcon
                      name={
                        notification.type.includes('incident')
                          ? 'alert'
                          : notification.type.includes('booking')
                            ? 'ticket'
                            : notification.type.includes('partnership')
                              ? 'link'
                              : 'bell'
                      }
                      size={15}
                    />
                  </span>
                  <div className="timeline-copy">
                    <div className="timeline-title">{notification.title}</div>
                    {preview ? (
                      <Disclosure className="notice-message" label="View update" expandedLabel="Hide update">
                        <div className="timeline-desc">{notification.message}</div>
                        {typeof notification.data.originName === 'string' && typeof notification.data.destinationName === 'string' && (
                          <div className="timeline-desc">{notification.data.originName} → {notification.data.destinationName}</div>
                        )}
                      </Disclosure>
                    ) : <div className="timeline-desc">{notification.message}</div>}
                    {!preview && getNotificationDetails(notification.data) ? (
                      <div className="timeline-desc">
                        Details: {getNotificationDetails(notification.data)}
                      </div>
                    ) : null}
                    <div className="timeline-time timeline-time-spaced">
                      {formatDateTime(notification.createdAt)}
                    </div>
                  </div>
                  <div className="notification-actions">
                    <span className="badge">{notification.readAt ? 'Read' : 'Unread'}</span>
                    {!notification.readAt ? (
                      <OperationForm action={markNotificationReadAction}>
                        <input name="notificationId" type="hidden" value={notification.id} />
                        <button
                          aria-label="Mark notification as read"
                          className="btn btn-quiet btn-small icon-only-button"
                          title="Mark as read"
                          type="submit"
                        >
                          <AppIcon name="check" size={15} />
                        </button>
                      </OperationForm>
                    ) : null}
                  </div>
                </article>
              ),
            }))}
          />
        ) : (
          <div className="empty">
            <div className="empty-mark">
              <AppIcon name="bell" size={16} />
            </div>
            <h3>No notifications yet</h3>
            <p>Booking, approval, and trip alerts for this account will appear here.</p>
          </div>
        )}
      </div>
    </section>
  )
}
