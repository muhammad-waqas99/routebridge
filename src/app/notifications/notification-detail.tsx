import { ArrowUpRight, Armchair, BusFront, CalendarClock, ChevronDown, MapPinned, UserRound, UsersRound } from 'lucide-react'
import Link from 'next/link'

import { formatDateTime, formatTime } from '@/lib/formatters'
import type { NotificationItem } from '@/lib/supabase/operations'
import type { UserRole } from '@/lib/supabase/roleAccess'
import { MailArt } from './mail-art'

export function TripLinks({ id }: { id: string }) {
  const query = '?tripId=' + encodeURIComponent(id)
  return (
    <div className="notice-trip-links">
      <Link href={'/driver/active' + query}><MapPinned size={17} />Active trip<ArrowUpRight size={16} /></Link>
      <Link href={'/driver/manifest' + query}><UsersRound size={17} />Passenger manifest<ArrowUpRight size={16} /></Link>
    </div>
  )
}

function destination(role: UserRole, category: string, type: string) {
  if (role === 'partner_admin' && type.includes('partner'))
    return { href: '/admin/partner/partnership', label: 'View partnerships' }
  if (role === 'partner_admin' && category === 'Trips')
    return { href: '/admin/partner/shared-transport', label: 'Shared transport' }
  if (role === 'college_admin' && type.includes('verification'))
    return { href: '/admin/verification', label: 'Student verification' }
  if (role === 'college_admin' && type.includes('partnership'))
    return { href: '/admin/partnerships', label: 'Partnerships' }
  if (type.includes('emergency') && role === 'college_admin')
    return { href: '/admin/college#emergency-queue', label: 'College transport' }
  if (type.includes('emergency') && role === 'student') return { href: '/missed-bus', label: 'Missed my bus' }
  if (role === 'parent_guardian') return { href: '/parent', label: 'Student overview' }
  if (role === 'student' && ['Bookings', 'Trips'].includes(category))
    return { href: '/bookings', label: 'My bookings' }
  if (category === 'Bookings' && ['college_admin', 'operator'].includes(role))
    return { href: '/admin/requests', label: 'Booking requests' }
  if (
    type.includes('incident') &&
    ['college_admin', 'partner_admin', 'operator', 'super_admin'].includes(role)
  )
    return { href: '/admin/incidents', label: 'Incidents' }
  if (role === 'driver' && category === 'Trips')
    return { href: '/driver/manifest', label: 'Passenger manifest' }
  return null
}

function departure(value: string) {
  return /^\d{1,2}:\d{2}(:\d{2})?$/.test(value) ? formatTime(value) : value
}

export function NotificationDetail({
  item,
  role,
  category,
}: {
  item: NotificationItem
  role: UserRole
  category: string
}) {
  const {
    routeName,
    studentName,
    originName,
    destinationName,
    pickupStopName,
    departureTime,
    totalSeats,
    availableSeats,
    vehicleName,
    bookingCode,
  } = item.data
  const tripId = role === 'driver' && typeof item.data.assignedTripId === 'string' ? item.data.assignedTripId : ''
  const { reportType, reportStatus, reportSeverity } = item.data
  const { queueId, reportId, pendingApprovalId } = item.data
  const managesTransport = role === 'operator' || role === 'college_admin' || role === 'super_admin'
  const agreementId = item.data.agreementId
  const link = role === 'public_transport_admin' && typeof item.data.publicRouteId === 'string'
    ? { href: '/admin/public-transport?routeId=' + encodeURIComponent(item.data.publicRouteId), label: 'Manage route' }
    : role === 'partner_admin' && typeof agreementId === 'string'
    ? { href: '/admin/partner/partnership?agreementId=' + encodeURIComponent(agreementId), label: 'View agreement' }
    : role === 'college_admin' && typeof pendingApprovalId === 'string'
    ? { href: '/admin/college#approval-' + encodeURIComponent(pendingApprovalId), label: 'Review emergency request' }
    : managesTransport && role !== 'super_admin' && typeof queueId === 'string'
    ? { href: '/admin/requests?bookingId=' + encodeURIComponent(queueId), label: 'Review request' }
    : (managesTransport || role === 'partner_admin') && typeof reportId === 'string'
      ? { href: '/admin/incidents?incidentId=' + encodeURIComponent(reportId), label: 'View incident' }
      : role === 'driver' && item.data.tripId && !tripId ? null : destination(role, category, item.type)
  const summaryInDetails =
    item.type.startsWith('booking_') &&
    typeof routeName === 'string' &&
    typeof studentName === 'string' &&
    item.message.startsWith(studentName + "'s booking for " + routeName + ' from ') &&
    item.message.endsWith('Seats: ' + availableSeats + ' of ' + totalSeats + ' available.')
  const fields = [
    { label: 'Student', value: studentName, Icon: UserRound },
    {
      label: 'Departure',
      value: typeof departureTime === 'string' ? departure(departureTime) : null,
      Icon: CalendarClock,
    },
    { label: 'Vehicle', value: vehicleName, Icon: BusFront },
    {
      label: 'Seats available',
      value:
        typeof availableSeats === 'number'
          ? String(availableSeats) + (typeof totalSeats === 'number' ? ' of ' + totalSeats : '')
          : null,
      Icon: Armchair,
    },
  ]
  const pickup = typeof pickupStopName === 'string' ? pickupStopName : originName
  return (
    <>
      <div className="inbox-hero" data-read={Boolean(item.readAt)}>
        <div>
          <h2>
            <small>
              {category} · {item.readAt ? 'Read' : 'Unread'}
            </small>
            {item.title}
          </h2>
          <time dateTime={item.createdAt}>{formatDateTime(item.createdAt)}</time>
        </div>
        <MailArt read={Boolean(item.readAt)} />
      </div>
      {!summaryInDetails && <p className="inbox-message">{item.message}</p>}
      {typeof routeName === 'string' && role !== 'public_transport_admin' && (
        <div className="inbox-journey">
          <h3>{routeName}</h3>
          {typeof pickup === 'string' && typeof destinationName === 'string' && (
            <div className="station-pair">
              <span>{pickup}</span>
              <span>{destinationName}</span>
            </div>
          )}
          {typeof originName === 'string' && originName !== pickup && <p>Route starts at {originName}</p>}
        </div>
      )}
      {(role === 'driver' || role === 'partner_admin' || managesTransport) && typeof reportType === 'string' && (
        <dl className="notice-report">
          <div><dt>Incident</dt><dd>{reportType}</dd></div>
          {typeof reportSeverity === 'string' && <div><dt>Severity</dt><dd>{reportSeverity}</dd></div>}
          {typeof reportStatus === 'string' && <div><dt>Current status</dt><dd>{reportStatus}</dd></div>}
        </dl>
      )}
      <dl className="inbox-facts">
        {fields.map(
          ({ label, value, Icon }) =>
            typeof value === 'string' &&
            value && (
              <div key={label}>
                <dt>
                  <Icon size={16} />
                  {label}
                </dt>
                <dd>{value}</dd>
              </div>
            ),
        )}
      </dl>
      <details className="inbox-info">
        <summary>
          Message details <ChevronDown size={17} />
        </summary>
        {summaryInDetails && <p className="inbox-original">{item.message}</p>}
        <dl>
          <div>
            <dt>Type</dt>
            <dd>{item.type.replaceAll('_', ' ')}</dd>
          </div>
          {typeof bookingCode === 'string' && (
            <div>
              <dt>Booking code</dt>
              <dd>{bookingCode}</dd>
            </div>
          )}
          <div>
            <dt>Received</dt>
            <dd>{formatDateTime(item.createdAt)} PKT</dd>
          </div>
          <div>
            <dt>Read</dt>
            <dd>{item.readAt ? formatDateTime(item.readAt) + ' PKT' : 'Not yet'}</dd>
          </div>
        </dl>
      </details>
      {tripId ? <TripLinks id={tripId} /> : link && (
        <Link href={link.href}>
          {link.label}
          <ArrowUpRight size={17} />
        </Link>
      )}
    </>
  )
}
