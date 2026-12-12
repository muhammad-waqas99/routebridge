import type { IncidentItem } from '@/lib/supabase/operations'
import { formatDate, formatDateTime, formatTime } from '@/lib/formatters'

export function IncidentDetails({ incident }: { incident: IncidentItem }) {
  return (
    <div className="text-sm">
      <div className="inline"><strong>{incident.incidentType}</strong><span className="badge danger">{incident.severity}</span><span className="badge">{incident.status}</span></div>
      <p className="timeline-desc">{incident.description}</p>
      {incident.reportedByName ? <p className="timeline-desc">Reported by: {incident.reportedByName}{incident.reportedByEmail ? ` · ${incident.reportedByEmail}` : ''}</p> : null}
      {incident.routeName ? <p className="timeline-desc">Trip: {incident.routeName} · {incident.originName} to {incident.destinationName} · {formatDate(incident.serviceDate)} at {formatTime(incident.departureTime)}</p> : null}
      {incident.bookingCode ? <p className="timeline-desc">Booking: {incident.bookingCode}{incident.studentName ? ` · Student: ${incident.studentName}` : ''}{incident.studentNumber ? ` · ${incident.studentNumber}` : ''}</p> : null}
      <p className="timeline-time" style={{ margin: '6px 0 0' }}>Reported {formatDateTime(incident.createdAt)}</p>
    </div>
  )
}
