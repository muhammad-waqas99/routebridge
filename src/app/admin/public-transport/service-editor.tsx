'use client'

import { X } from 'lucide-react'
import dynamic from 'next/dynamic'
import { useEffect, useRef } from 'react'
import { CustomSelect } from '@/components/ui/custom-select'
import { OperationForm } from '@/components/ui/operation-form'
import type { PublicService, PublicStop } from '../../public-transport/services'
import { changeAvailability, savePublicStop, saveService } from './actions'

const StopLocation = dynamic(() => import('../../operator/routes/stop-location').then((module) => module.StopLocation), {
  ssr: false, loading: () => <p>Loading location picker…</p>,
})

export type Editor = { kind: 'route'; route?: PublicService } | { kind: 'stop'; route: PublicService; stop?: PublicStop }
  | { kind: 'status'; route: PublicService }

function RouteFields({ route }: { route?: PublicService }) {
  const levels = ['unknown', 'low', 'medium', 'high']
  if (route?.crowd === 'moderate') levels.splice(2, 1, 'moderate')
  return (
    <div className="op-fields">
      <label className="field">Route name
        <input className="input" name="name" required minLength={2} maxLength={100} defaultValue={route?.name} />
      </label>
      <label className="field">Provider
        <input className="input" name="providerName" required minLength={2} maxLength={100} defaultValue={route?.provider} />
      </label>
      <label className="field">Mode
        <input className="input" name="mode" required minLength={2} maxLength={50} defaultValue={route?.mode} placeholder="Bus, metro, rail…" />
      </label>
      <div className="field">Availability
        <CustomSelect name="status" label="Availability" defaultValue={route?.status ?? 'active'} options={[
          { value: 'active', label: 'Active · Public' }, { value: 'inactive', label: 'Inactive · Hidden' },
        ]} />
      </div>
      <label className="field">Minimum fare (PKR)
        <input className="input" name="fareMin" required type="number" min="0" max="99999999.99" step=".01" defaultValue={route?.fareMin ?? ''} />
      </label>
      <label className="field">Maximum fare (PKR)
        <input className="input" name="fareMax" required type="number" min="0" max="99999999.99" step=".01" defaultValue={route?.fareMax ?? ''} />
      </label>
      <label className="field">Average wait (min)
        <input className="input" name="averageWaitMinutes" type="number" min="0" max="240" required defaultValue={route?.wait ?? 0} />
      </label>
      <label className="field">Transfers
        <input className="input" name="transferCount" type="number" min="0" max="20" required defaultValue={route?.transfers ?? 0} />
      </label>
      <div className="field pt-wide">Crowd level
        <CustomSelect name="crowdLevel" label="Crowd level" defaultValue={route?.crowd ?? 'unknown'}
          options={levels.map((value) => ({ value, label: value[0].toUpperCase() + value.slice(1) }))} />
      </div>
      <label className="field">Service notes
        <textarea className="input" name="serviceNotes" rows={2} maxLength={500} defaultValue={route?.serviceNotes} />
      </label>
      <label className="field">Safety notes
        <textarea className="input" name="safetyNotes" rows={2} maxLength={500} defaultValue={route?.safetyNotes} />
      </label>
    </div>
  )
}

function StopFields({ route, stop }: { route: PublicService; stop?: PublicStop }) {
  return (
    <div className="op-fields">
      <label className="field">Stop name
        <input className="input" name="name" required minLength={2} maxLength={100} defaultValue={stop?.name} />
      </label>
      {stop && <input type="hidden" name="stopId" value={stop.id} />}
      <label className="field">Stop number
        <input className="input" type="number" name="sequence" required min="1" max="9999"
          defaultValue={stop?.sequenceNumber ?? (route.stops.at(-1)?.sequenceNumber ?? 0) + 1} />
      </label>
      <label className="field">Estimated arrival
        <input className="input" type="time" name="arrival" defaultValue={stop?.scheduledArrivalTime?.slice(0, 5)} />
      </label>
      <label className="field">Walking time (min)
        <input className="input" type="number" name="walk" min="0" max="240" defaultValue={stop?.walk ?? ''} />
      </label>
      <StopLocation route={route} initial={stop} />
    </div>
  )
}

type Props = { editor: Editor; close: () => void; saved: (id: string, message: string) => void }

export function ServiceEditor({ editor, close, saved }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const { kind, route } = editor
  const active = route?.status === 'active'
  const title = kind === 'route' ? (route ? 'Edit route' : 'Add route') :
    kind === 'stop' ? (editor.stop ? 'Edit stop' : 'Add stop') : (active ? 'Deactivate route' : 'Activate route')

  useEffect(() => { dialog.current?.showModal() }, [])

  async function save(data: FormData) {
    const result = kind === 'status' ? await changeAvailability(route.id, active ? 'inactive' : 'active') :
      kind === 'stop' ? await savePublicStop(data) : await saveService(data)
    if ('error' in result) return result.error
    dialog.current?.close()
    saved(result.routeId, result.message)
  }

  return (
    <dialog className="hub-panel op-dialog mr-editor" ref={dialog} onClose={close} aria-labelledby="service-editor-title">
      <div className="hub-row">
        <h2 id="service-editor-title">{title}</h2>
        <button aria-label="Close form" onClick={() => dialog.current?.close()}><X size={18} /></button>
      </div>
      <OperationForm action={save}>
        {route && <input type="hidden" name="routeId" value={route.id} />}
        {kind === 'route' && <RouteFields route={route} />}
        {kind === 'stop' && <><p>{route.name}</p><StopFields route={route} stop={editor.stop} /></>}
        {kind === 'status' && <p>{route.name} will {active ? 'be hidden from' : 'appear in'} public information and missed bus suggestions.</p>}
        <button className="btn btn-primary" type="submit">{kind === 'status' ? title : 'Save ' + kind}</button>
      </OperationForm>
    </dialog>
  )
}
