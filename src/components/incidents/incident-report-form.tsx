import { OperationForm } from '@/components/ui/operation-form'
import { reportIncidentAction } from '@/app/actions/operations'
import { CustomSelect } from '@/components/ui/custom-select'

export function IncidentReportForm({ tripId, bookingId }: { tripId?: string; bookingId?: string }) {
  return (
    <OperationForm action={reportIncidentAction} className="divider-form">
      {tripId ? <input name="tripId" type="hidden" value={tripId} /> : null}
      {bookingId ? <input name="bookingId" type="hidden" value={bookingId} /> : null}
      <p className="panel-title">Report an incident</p>
      <div className="form-grid three-fields">
        <input className="input" name="incidentType" placeholder="Incident type" required />
        <CustomSelect
          name="severity"
          defaultValue="low"
          options={[
            { value: 'low', label: 'Low severity' },
            { value: 'medium', label: 'Medium severity' },
            { value: 'high', label: 'High severity' },
            { value: 'critical', label: 'Critical severity' },
          ]}
        />
        <input className="input" name="description" placeholder="What happened?" required />
      </div>
      <button className="btn btn-danger" type="submit">Report incident</button>
    </OperationForm>
  )
}
