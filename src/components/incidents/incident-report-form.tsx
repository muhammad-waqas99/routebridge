import { reportIncidentAction } from '@/app/actions/operations'

export function IncidentReportForm({ tripId, bookingId }: { tripId?: string; bookingId?: string }) {
  return (
    <form action={reportIncidentAction} className="mt-4 border-t border-slate-200 pt-4">
      {tripId ? <input name="tripId" type="hidden" value={tripId} /> : null}
      {bookingId ? <input name="bookingId" type="hidden" value={bookingId} /> : null}
      <p className="text-sm font-medium text-slate-900">Report an incident</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <input className="border border-slate-300 px-3 py-2 text-sm" name="incidentType" placeholder="Incident type" required />
        <select className="border border-slate-300 px-3 py-2 text-sm" defaultValue="low" name="severity">
          <option value="low">Low severity</option>
          <option value="medium">Medium severity</option>
          <option value="high">High severity</option>
          <option value="critical">Critical severity</option>
        </select>
        <input className="border border-slate-300 px-3 py-2 text-sm" name="description" placeholder="What happened?" required />
      </div>
      <button className="mt-3 border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700" type="submit">Report incident</button>
    </form>
  )
}
