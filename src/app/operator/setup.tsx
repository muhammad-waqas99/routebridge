'use client'

import { Plus, X } from 'lucide-react'
import { useRef, useState } from 'react'

import { saveOperatorChange } from '@/app/actions/operations'
import { CustomSelect, type CustomSelectOption } from '@/components/ui/custom-select'
import { OperationForm } from '@/components/ui/operation-form'
import type { Fleet } from './fleet'

const kinds = {
  trip: 'Schedule trip',
  vehicle: 'Add vehicle',
  driver: 'Link driver',
  route: 'Create route',
  stop: 'Add stop',
}
type Kind = keyof typeof kinds
const confirmations: Record<Kind, string> = {
  trip: 'Trip scheduled.', vehicle: 'Vehicle added.', driver: 'Driver linked. Verification is pending.',
  route: 'Route created. You can now add stops.', stop: 'Stop added.',
}
export const vehicleStatuses = ['active', 'maintenance', 'inactive']
export const driverStatuses = ['pending', 'verified', 'rejected']

export function options(values: string[]) {
  return values.map((value) => ({ value, label: value[0].toUpperCase() + value.slice(1).replaceAll('_', ' ') }))
}

function Picker({ label, name, choices }: { label: string; name: string; choices: CustomSelectOption[] }) {
  return (
    <div className="field">
      {label}
      <CustomSelect name={name} label={label} required options={choices} disabled={!choices.length}
        placeholder={choices.length ? 'Choose ' + label.toLowerCase() : 'None available'} />
    </div>
  )
}

export function RouteFields({ colleges }: { colleges: CustomSelectOption[] }) {
  return (
    <>
      <Picker name="collegeId" label="College" choices={colleges} />
      {['name', 'originName', 'destinationName'].map((name, i) => (
        <label className="field" key={name}>{['Route name', 'Origin', 'Destination'][i]}
          <input className="input" name={name} required minLength={2} maxLength={100} />
        </label>
      ))}
      <label className="field">Duration (minutes)<input className="input" name="estimatedDurationMinutes" type="number" min="1" max="600" required /></label>
      <label className="field">Fare (PKR)<input className="input" name="fare" type="number" min="0" max="100000" step=".01" required /></label>
    </>
  )
}

export function TripFields({ vehicles, drivers, today }: { vehicles: CustomSelectOption[]; drivers: CustomSelectOption[]; today: string }) {
  return (
    <>
      <Picker name="vehicleId" label="Vehicle" choices={vehicles} />
      <Picker name="driverUserId" label="Driver" choices={drivers} />
      <label className="field">Service date<input className="input" name="serviceDate" type="date" defaultValue={today} required /></label>
      <label className="field">Departure time<input className="input" name="departureTime" type="time" required /></label>
    </>
  )
}

export function StopFields({ sequence, children }: { sequence?: number; children?: React.ReactNode }) {
  return (
    <>
      <label className="field">Stop name<input className="input" name="name" minLength={2} maxLength={100} required /></label>
      <label className="field">Sequence<input className="input" name="sequenceNumber" defaultValue={sequence} type="number" min="1" required /></label>
      <label className="field">Arrival time<input className="input" name="scheduledArrivalTime" type="time" required /></label>
      {children ?? <>
        <label className="field">Latitude (optional)<input className="input" name="latitude" type="number" step="any" min="-90" max="90" /></label>
        <label className="field">Longitude (optional)<input className="input" name="longitude" type="number" step="any" min="-180" max="180" /></label>
      </>}
    </>
  )
}

type SetupProps = {
  fleet: Fleet
  colleges: CustomSelectOption[]
  accounts: CustomSelectOption[]
  today: string
  fleetOnly?: boolean
}

export function Setup({ fleet, colleges, accounts, today, fleetOnly }: SetupProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [kind, setKind] = useState<Kind>(fleetOnly ? 'vehicle' : 'trip')
  const [session, setSession] = useState(0)
  const routes = fleet.routes.filter((item) => kind !== 'trip' || item.status === 'active')
    .map(({ id, name }) => ({ value: id, label: name }))
  const vehicles = fleet.vehicles.filter((item) => item.status === 'active')
    .map((item) => ({ value: item.id, label: item.name + ' · ' + item.registration }))
  const drivers = fleet.drivers.filter((item) => item.status === 'verified')
    .map((item) => ({ value: item.id, label: item.name + ' · ' + item.license }))
  const unavailable = kind === 'trip' && (!routes.length || !vehicles.length || !drivers.length)
  const disabled = unavailable || (kind === 'driver' && !accounts.length) ||
    (kind === 'stop' && !routes.length) || (kind === 'route' && !colleges.length)

  function open(next: Kind) {
    setSession((previous) => previous + 1)
    setKind(next)
    dialog.current?.showModal()
  }

  return (
    <>
      <div className="op-buttons">
        {fleetOnly ? <>
          <button onClick={() => open('driver')}>Link driver</button>
          <button onClick={() => open('vehicle')}><Plus size={17} />Add vehicle</button>
        </> : <>
          <button onClick={() => open('vehicle')}>Fleet setup</button>
          <button onClick={() => open('trip')}><Plus size={17} />Schedule trip</button>
        </>}
      </div>
      <dialog ref={dialog} className="op-dialog hub-panel" aria-labelledby="op-form-title">
        <div className="hub-row">
          <h2 id="op-form-title">{kinds[kind]}</h2>
          <button aria-label="Close setup" onClick={() => dialog.current?.close()}><X size={18} /></button>
        </div>
        <div className="shift-filters">
          {(Object.keys(kinds) as Kind[]).filter((key) => !fleetOnly || key === 'vehicle' || key === 'driver').map((key) => (
            <button key={key} aria-pressed={kind === key} onClick={() => setKind(key)}>{key}</button>
          ))}
        </div>
        <OperationForm action={saveOperatorChange.bind(null, kind)} successMessage={confirmations[kind]} key={kind + session}>
          <div className="op-fields">
            {(kind === 'trip' || kind === 'stop') && <Picker name="routeId" label="Route" choices={routes} />}
            {kind === 'trip' && <TripFields vehicles={vehicles} drivers={drivers} today={today} />}
            {kind === 'vehicle' && (
              <>
                <label className="field">Vehicle name<input className="input" name="name" minLength={2} maxLength={100} required /></label>
                <label className="field">Registration number<input className="input" name="registrationNumber" minLength={2} maxLength={30} required /></label>
                <label className="field">Seat capacity<input className="input" name="seatCapacity" type="number" min="1" max="200" required /></label>
                <div className="field">Status<CustomSelect label="Status" name="status" options={options(vehicleStatuses)} defaultValue="active" /></div>
              </>
            )}
            {kind === 'driver' && (
              <>
                <Picker name="driverUserId" label="Driver account" choices={accounts} />
                <label className="field">License number<input className="input" name="licenseNumber" minLength={2} maxLength={50} required /></label>
              </>
            )}
            {kind === 'route' && <RouteFields colleges={colleges} />}
            {kind === 'stop' && <StopFields />}
          </div>
          {kind === 'driver' && <p>Linking a driver resets verification to pending.</p>}
          {unavailable && <p>Scheduling requires an active route, an active vehicle and a verified driver.</p>}
          <button disabled={disabled} className="btn btn-primary" type="submit">{kind === 'trip' ? 'Save trip' : 'Save ' + kind}</button>
        </OperationForm>
      </dialog>
    </>
  )
}
