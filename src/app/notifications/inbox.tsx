'use client'

import {
  Bell,
  BusFront,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Inbox as InboxIcon,
  Mail,
  MailOpen,
  MapPin,
  Route,
  RefreshCw,
  SearchX,
  ShieldAlert,
  Ticket,
  Users,
  X,
} from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useRef, useState, useTransition, type FormEvent } from 'react'

import { CustomSelect } from '@/components/ui/custom-select'
import { SearchField } from '@/components/ui/search-field'
import { formatDateTime } from '@/lib/formatters'
import type { NotificationItem } from '@/lib/supabase/operations'
import type { UserRole } from '@/lib/supabase/roleAccess'
import { updateReadStatus } from './actions'
import { MailArt } from './mail-art'
import { NotificationDetail } from './notification-detail'

const categories = {
  Routes: Route,
  Stops: MapPin,
  Trips: BusFront,
  Bookings: Ticket,
  Alerts: ShieldAlert,
  Partnerships: Users,
  Other: Bell,
}
const tabs = ['All', 'Unread', 'Read'] as const
const tabIcons = { All: InboxIcon, Unread: Mail, Read: MailOpen }
const orders = [
  { value: 'recent', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'unread', label: 'Unread first' },
]

function categoryOf(type: string): keyof typeof categories {
  if (type.startsWith('public_route')) return 'Routes'
  if (type.startsWith('public_stop')) return 'Stops'
  if (/emergency|incident|alert/.test(type)) return 'Alerts'
  if (/boarded|no_show|completed|trip|delay|manifest/.test(type)) return 'Trips'
  if (/booking|seat|waitlist/.test(type)) return 'Bookings'
  if (type.includes('partner')) return 'Partnerships'
  return 'Other'
}

type Props = {
  items: NotificationItem[]
  role: UserRole
  failed: boolean
  hasOlder: boolean
  onClearTrip?: () => void
}

export function Inbox({ items, role, failed, hasOlder, onClearTrip }: Props) {
  const navigable = ['driver', 'operator', 'college_admin', 'partner_admin', 'public_transport_admin', 'super_admin'].includes(role)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [order, setOrder] = useState('recent')
  const [tab, setTab] = useState<(typeof tabs)[number]>('All')
  const [selected, setSelected] = useState('')
  const [reading, setReading] = useState(false)
  const [limit, setLimit] = useState(10)
  const [failure, setFailure] = useState({ id: '', message: '' })
  const [feedback, setFeedback] = useState('')
  const [pending, startUpdate] = useTransition()
  const [refreshing, startRefresh] = useTransition()
  const router = useRouter()
  const list = useRef<HTMLElement>(null)
  const detail = useRef<HTMLElement>(null)
  const busy = pending || refreshing
  const groups = [...new Set(items.map((item) => categoryOf(item.type)))]
  const topic = groups.find((group) => group === category) ?? ''
  const term = query.trim().toLowerCase()
  const scoped = items.filter((item) => {
    const { routeName, studentName, originName, destinationName, pickupStopName, bookingCode } = item.data
    return (
      (!topic || categoryOf(item.type) === topic) &&
      [
        item.title,
        item.message,
        routeName,
        studentName,
        originName,
        destinationName,
        pickupStopName,
        bookingCode,
        ...(navigable ? [item.data.reportType, item.data.reportStatus, item.data.reportSeverity, item.data.vehicleName] : []),
      ]
        .join(' ')
        .toLowerCase()
        .includes(term)
    )
  })
  const unread = scoped.filter((item) => !item.readAt)
  const counts = { All: scoped.length, Unread: unread.length, Read: scoped.length - unread.length }
  const results = scoped.filter((item) => tab === 'All' || (tab === 'Read') === Boolean(item.readAt))
  if (order === 'oldest') results.reverse()
  if (order === 'unread') results.sort((a, b) => Number(Boolean(a.readAt)) - Number(Boolean(b.readAt)))
  const visible = results.slice(0, limit)
  const current = visible.find((item) => item.id === selected) ?? visible[0]
  const position = visible.indexOf(current)
  const targets = visible.filter((item) => !item.readAt).map((item) => item.id)
  const filtered = Boolean(term || topic || tab !== 'All' || order !== 'recent')

  function reset() {
    setFeedback('')
    setQuery('')
    setTab('All')
    setOrder('recent')
    setCategory('')
    setLimit(10)
    setSelected('')
    setReading(false)
  }

  function scrollToPanel(panel: HTMLElement | null) {
    if (!panel) return
    panel.focus({ preventScroll: true })
    panel.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    })
  }

  function openItem(id: string) {
    setSelected(id)
    const narrow = window.matchMedia('(max-width:900px)').matches
    if (navigable) setReading(true)
    if (narrow || (detail.current?.getBoundingClientRect().top ?? 100) < 70)
      requestAnimationFrame(() => scrollToPanel(detail.current))
  }

  function backToList() {
    setReading(false)
    requestAnimationFrame(() => {
      const row = list.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')
      scrollToPanel(navigable && row ? row : list.current)
    })
  }

  function changeRead(ids: string[], read: boolean, source: string) {
    if (busy || !ids.length) return
    setFailure({ id: '', message: '' })
    setFeedback('')
    const fromDetail = source === 'detail'
    startUpdate(async () => {
      try {
        const error = await updateReadStatus(ids, read)
        if (error) {
          setFailure({ id: source, message: error })
          return
        }
        if (fromDetail && tab !== 'All' && window.matchMedia('(max-width:900px)').matches) {
          backToList()
        }
        const subject = ids.length === 1 ? 'Notification' : ids.length + ' notifications'
        setFeedback(subject + (read ? ' marked as read.' : ' marked as unread.'))
      } catch {
        setFailure({ id: source, message: 'Unable to save. Refresh the inbox and try again.' })
      }
    })
  }

  function submitRow(event: FormEvent<HTMLFormElement>, item: NotificationItem) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    changeRead([String(data.get('notificationId'))], !item.readAt, item.id)
  }

  const refreshButton = (
    <button
      type="button"
      title="Refresh inbox"
      aria-label="Refresh inbox"
      className="inbox-refresh"
      disabled={busy}
      aria-busy={refreshing}
      onClick={() => {
        setFeedback('')
        setFailure({ id: '', message: '' })
        startRefresh(() => router.refresh())
      }}
    >
      <RefreshCw size={18} />
    </button>
  )

  if (failed || !items.length)
    return (
      <section className="inbox-empty">
        {navigable ? <MailArt read={!failed} /> : <InboxIcon size={34} />}
        <h2>{failed ? 'Unable to load notifications' : onClearTrip ? 'No updates for this trip' : 'No notifications yet'}</h2>
        <p>
          {failed ? 'Refresh your inbox to try again.' : role === 'super_admin'
            ? 'Incident updates and platform notices for your account will appear here.'
            : role === 'public_transport_admin'
            ? 'Route availability, fare and stop changes will appear here when you save them.'
            : role === 'partner_admin'
            ? 'Partnership requests, shared route alerts and incident updates will appear here.'
            : role === 'operator' || role === 'college_admin'
            ? 'Booking requests, service alerts and incident reports will appear here.'
            : navigable
            ? hasOlder ? 'No matches in the latest 50 notifications.' : 'Trip notices and updates to your incident reports will appear here.'
            : 'Your transport updates will appear here.'}
        </p>
        {onClearTrip && <button onClick={onClearTrip}>Show all departures</button>}
        {refreshButton}
      </section>
    )

  return (
    <>
      <div className="finder-controls inbox-toolbar">
        <SearchField
          label="Search notifications"
          placeholder="Search updates"
          value={query}
          onChange={(value) => {
            setReading(false)
            setFeedback('')
            setQuery(value)
            setLimit(10)
          }}
        />
        <CustomSelect
          name="category"
          label="Notification category"
          value={topic}
          options={[
            { value: '', label: 'All categories' },
            ...groups.map((value) => ({ value, label: value })),
          ]}
          onValueChange={(value) => {
            setReading(false)
            setFeedback('')
            setCategory(value)
            setLimit(10)
          }}
        />
        <CustomSelect
          name="order"
          label="Sort notifications"
          value={order}
          onValueChange={(value) => { setReading(false); setOrder(value) }}
          options={orders}
        />
        {refreshButton}
        <button
          type="button"
          className="inbox-bulk"
          disabled={busy || !targets.length}
          onClick={() => changeRead(targets, true, 'bulk')}
        >
          <CheckCheck size={18} />
          {targets.length ? 'Mark ' + targets.length + ' as read' : 'No unread results'}
        </button>
      </div>
      <div className="inbox-heading">
        <div className="inbox-tabs" role="group" aria-label="Read status">
          {tabs.map((name) => {
            const Icon = tabIcons[name]
            return (
              <button
                key={name}
                type="button"
                aria-pressed={tab === name}
                onClick={() => {
                  setReading(false)
                  setFeedback('')
                  setTab(name)
                  setLimit(10)
                }}
              >
                {navigable && <i><Icon size={19} /></i>}
                {name} <span>{counts[name]}</span>
              </button>
            )
          })}
        </div>
        <span role="status">
          {feedback ||
            (hasOlder
              ? 'Latest 50 notifications'
              : visible.length + ' of ' + results.length + (results.length === 1 ? ' update' : ' updates'))}
        </span>
        {feedback && (
          <button type="button" aria-label="Dismiss confirmation" onClick={() => setFeedback('')}>
            <X size={16} />
          </button>
        )}
        {filtered && results.length > 0 && (
          <button type="button" onClick={reset}>
            Clear filters
          </button>
        )}
      </div>
      {failure.message && failure.id !== 'detail' && !visible.some((item) => item.id === failure.id) && (
        <p role="alert" className="notice warning">
          {failure.message}
        </p>
      )}
      {current ? (
        <div className="inbox-layout" data-reading={navigable && reading}>
          <section className="inbox-feed" aria-label="Inbox" ref={list} tabIndex={-1}>
            {visible.map((item) => {
              const group = categoryOf(item.type)
              const Icon = categories[group]
              const active = current.id === item.id
              const route = item.data.routeName
              return (
                <article key={item.id} data-unread={!item.readAt} data-current={active}>
                  <button
                    type="button"
                    className="inbox-open"
                    aria-controls="update-detail"
                    aria-pressed={active}
                    onClick={() => openItem(item.id)}
                  >
                    <i data-group={group}>
                      <Icon size={20} />
                    </i>
                    <span className="inbox-subject">
                      <strong>{item.title}</strong>
                      <span>{typeof route === 'string' ? route : item.message}</span>
                      <time dateTime={item.createdAt}>{formatDateTime(item.createdAt)}</time>
                    </span>
                  </button>
                  <form onSubmit={(event) => submitRow(event, item)}>
                    <input type="hidden" name="notificationId" value={item.id} />
                    <span>{item.readAt ? 'Read' : 'Unread'}</span>
                    <button
                      type="submit"
                      disabled={busy}
                      title={item.readAt ? 'Mark as unread' : 'Mark as read'}
                      aria-label={item.readAt ? 'Mark notification as unread' : 'Mark notification as read'}
                    >
                      {item.readAt ? <Mail size={17} /> : <MailOpen size={17} />}
                    </button>
                  </form>
                  {failure.id === item.id && (
                    <p role="alert" className="notice warning">
                      {failure.message}
                    </p>
                  )}
                </article>
              )
            })}
            {results.length > limit && (
              <button type="button" className="inbox-more" onClick={() => setLimit(limit + 10)}>
                Show more notifications ({results.length - limit} remaining)
              </button>
            )}
          </section>
          <section
            className="inbox-detail"
            id="update-detail"
            tabIndex={-1}
            ref={detail}
            aria-label="Notification details"
          >
            {navigable && (
              <div className="notice-navigation">
                <strong>Message</strong>
                <button className="notice-return" onClick={backToList}><ChevronLeft size={17} />Back to inbox</button>
                <span aria-live="polite">{position + 1} of {results.length}</span>
                <button aria-label="Previous notification" disabled={position === 0} onClick={() => openItem(results[position - 1].id)}>
                  <ChevronLeft size={17} />
                </button>
                <button aria-label="Next notification" disabled={position + 1 >= results.length} onClick={() => {
                  if (position + 1 >= limit) setLimit(limit + 10)
                  openItem(results[position + 1].id)
                }}>
                  <ChevronRight size={17} />
                </button>
              </div>
            )}
            <NotificationDetail
              key={current.id}
              item={current}
              role={role}
              category={categoryOf(current.type)}
            />
            {failure.id === 'detail' && (
              <p className="notice warning" role="alert">
                {failure.message}
              </p>
            )}
            <button
              className="inbox-toggle"
              type="button"
              disabled={busy}
              onClick={() => changeRead([current.id], !current.readAt, 'detail')}
            >
              {current.readAt ? <Mail size={17} /> : <Check size={17} />}{' '}
              {current.readAt ? 'Mark as unread' : 'Mark as read'}
            </button>
            {!navigable && <button className="inbox-back" type="button" onClick={backToList}>
              Back to inbox
            </button>}
          </section>
        </div>
      ) : (
        <section className="inbox-empty">
          {tab === 'Unread' && !term && !topic ? <CheckCheck size={34} /> : <SearchX size={34} />}
          <h2>
            {tab === 'Unread' && !term && !topic
              ? hasOlder
                ? 'No unread updates in the latest 50'
                : 'You’re all caught up'
              : 'No matching notifications.'}
          </h2>
          <button type="button" onClick={reset}>
            Clear filters
          </button>
        </section>
      )}
    </>
  )
}
