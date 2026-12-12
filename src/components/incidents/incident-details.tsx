import type { IncidentItem } from '@/lib/supabase/operations'
import { formatDate, formatDateTime, formatTime } from '@/lib/formatters'

export function IncidentDetails({ incident }: { incident: IncidentItem }) {
  return (
    <div className="text-sm">
      <p className="font-medium">{incident.incidentType} · {incident.severity} · {incident.status}</p>
      <p className="mt-1 text-slate-600">{incident.description}</p>
      {incident.reportedByName ? <p className="mt-2 text-slate-600">Reported by: {incident.reportedByName}{incident.reportedByEmail ? ` · ${incident.reportedByEmail}` : ''}</p> : null}
      {incident.routeName ? <p className="mt-1 text-slate-600">Trip: {incident.routeName} · {incident.originName} to {incident.destinationName} · {formatDate(incident.serviceDate)} at {formatTime(incident.departureTime)}</p> : null}
      {incident.bookingCode ? <p className="mt-1 text-slate-600">Booking: {incident.bookingCode}{incident.studentName ? ` · Student: ${incident.studentName}` : ''}{incident.studentNumber ? ` · ${incident.studentNumber}` : ''}</p> : null}
      <p className="mt-2 text-xs text-slate-500">Reported {formatDateTime(incident.createdAt)}</p>
    </div>
  )
}
