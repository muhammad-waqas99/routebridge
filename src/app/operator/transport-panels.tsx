import { ArrowUpRight, ChevronDown } from 'lucide-react'
import Link from 'next/link'
import type { IncidentItem } from '@/lib/supabase/operations'
import { updateIncidentAction } from '@/app/actions/operations'
import { IncidentDetails } from '@/components/incidents/incident-details'
import { IncidentReportForm } from '@/components/incidents/incident-report-form'
import { RecordList } from '@/components/layout/record-list'
import { CustomSelect } from '@/components/ui/custom-select'
import { OperationForm } from '@/components/ui/operation-form'

export function Incidents({ items, failed }: { items: IncidentItem[]; failed: boolean }) {
  return (
    <section id="incidents" className="hub-panel op-queue shift-report">
      <div className="hub-row">
        <h2>Incidents</h2>
        <Link href="/admin/incidents">View all <ArrowUpRight size={16} /></Link>
      </div>
      {failed ? <p role="alert">Incident reports unavailable.</p> : items.length ? (
        <RecordList label="incidents" pageSize={3} entries={items.map((item) => ({
          id: item.id,
          group: item.status,
          keywords: [item.incidentType, item.description, item.routeName, item.severity].join(' '),
          content: (
            <article className="op-incident">
              <IncidentDetails incident={item} />
              <OperationForm action={updateIncidentAction} className="op-incident-form" successMessage="Incident updated.">
                <input name="incidentId" type="hidden" value={item.id} />
                <input className="input" name="notes" aria-label="Action note" maxLength={500} placeholder="Action note" />
                <CustomSelect label="Incident status" name="status" defaultValue={item.status} key={item.status}
                  options={[
                    { value: 'open', label: 'Open' }, { value: 'investigating', label: 'Investigating' },
                    { value: 'resolved', label: 'Resolved' }, { value: 'closed', label: 'Closed' },
                  ]} />
                <button className="btn btn-primary" type="submit">Update</button>
              </OperationForm>
            </article>
          ),
        }))} />
      ) : <p>No incidents reported.</p>}
      <details className="op-report">
        <summary>Report an incident <ChevronDown size={18} /></summary>
        <IncidentReportForm successMessage="Incident reported." />
      </details>
    </section>
  )
}

export function NetworkMetrics({ analytics }: { analytics: Record<string, number> }) {
  return (
    <details className="hub-panel op-analytics">
      <summary>All transport metrics <ChevronDown size={19} /></summary>
      <dl>
        {Object.entries(analytics).map(([key, value]) => {
          const label = key.replaceAll('_', ' ').replaceAll(/([A-Z])/g, ' $1').toLowerCase()
          const percentage = label === 'approval rate' || label === 'seat utilization'
          const number = percentage && key.includes('_') ? value * 100 : value
          return (
            <div key={key}>
              <dt>{label}</dt>
              <dd>{Number(number.toFixed(1))}{percentage && '%'}</dd>
            </div>
          )
        })}
      </dl>
    </details>
  )
}
