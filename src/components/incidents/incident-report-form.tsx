import { OperationForm } from '@/components/ui/operation-form'
import { reportIncidentAction } from '@/app/actions/operations'
import { CustomSelect } from '@/components/ui/custom-select'

export function IncidentReportForm({ tripId, bookingId, successMessage }: { tripId?: string; bookingId?: string; successMessage?: string }) {
  return (
    <OperationForm action={reportIncidentAction} className="divider-form" successMessage={successMessage}>
      {tripId ? <input name="tripId" type="hidden" value={tripId} /> : null}
      {bookingId ? <input name="bookingId" type="hidden" value={bookingId} /> : null}
      <p className="panel-title">Report an incident</p>
      <div className="form-grid three-fields incident-fields">
        <label className="field">Incident type<input className="input" name="incidentType" placeholder="Incident type" required /></label>
        <div className="field">Severity<CustomSelect
          name="severity"
          defaultValue="low"
          options={[
            { value: 'low', label: 'Low severity' },
            { value: 'medium', label: 'Medium severity' },
            { value: 'high', label: 'High severity' },
            { value: 'critical', label: 'Critical severity' },
          ]}
        /></div>
        <label className="field">Description<input className="input" name="description" placeholder="What happened?" required /></label>
      </div>
      <button className="btn btn-danger" type="submit">Report incident</button>
    </OperationForm>
  )
}
