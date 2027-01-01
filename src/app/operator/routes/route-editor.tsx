'use client'

import dynamic from 'next/dynamic'
import { X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { saveOperatorChange } from '@/app/actions/operations'
import { OperationForm } from '@/components/ui/operation-form'
import { RouteFields, StopFields, TripFields } from '../setup'
import type { ManagedRoute, RouteBoardProps } from './managed-routes'

const StopLocation = dynamic(() => import('./stop-location').then((module) => module.StopLocation), {
  ssr: false, loading: () => <p>Loading location picker…</p>,
})

const titles = { route: 'Create route', stop: 'Add stop', trip: 'Schedule trip' }
export type EditorKind = keyof typeof titles

type EditorProps = Pick<RouteBoardProps, 'drivers' | 'vehicles' | 'colleges' | 'clock'> & {
  kind: EditorKind
  route?: ManagedRoute
  onClose: () => void
  onSaved: (name: string) => void
}

export function RouteEditor({ kind, route, vehicles, drivers, colleges, clock, onClose, onSaved }: EditorProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const sequence = (route?.stops.at(-1)?.sequenceNumber ?? 0) + 1
  const missing = kind === 'route' && !colleges.length ? 'A verified college is required.' :
    kind === 'trip' && (!vehicles.length || !drivers.length) ? 'An active vehicle and a verified driver are required.' : ''

  useEffect(() => {
    dialog.current?.showModal()
  }, [])

  async function save(data: FormData) {
    const error = await saveOperatorChange(kind, data)
    if (!error) {
      dialog.current?.close()
      onSaved(String(data.get('name') ?? ''))
    }
    return error
  }

  return (
    <dialog ref={dialog} className="hub-panel op-dialog mr-editor" onClose={onClose} aria-labelledby="route-form-title">
      <div className="hub-row">
        <h2 id="route-form-title">{titles[kind]}</h2>
        <button aria-label="Close form" onClick={() => dialog.current?.close()}><X size={18} /></button>
      </div>
      {route && <p>{route.name}</p>}
      <OperationForm action={save}>
        {route && <input type="hidden" name="routeId" value={route.id} />}
        <div className="op-fields">
          {kind === 'route' && <RouteFields colleges={colleges} />}
          {kind === 'trip' && <TripFields vehicles={vehicles} drivers={drivers} today={clock.date} />}
          {kind === 'stop' && route && (
            <StopFields sequence={sequence}>
              <StopLocation route={route} />
            </StopFields>
          )}
        </div>
        {missing && <p>{missing}</p>}
        <button className="btn btn-primary" disabled={Boolean(missing)} type="submit">Save {kind}</button>
      </OperationForm>
    </dialog>
  )
}
