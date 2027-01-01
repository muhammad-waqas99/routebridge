'use client'

import { Armchair, ArrowUpRight, BusFront, ContactRound, ShieldCheck } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { CustomSelect } from '@/components/ui/custom-select'
import { formatDate, formatTime } from '@/lib/formatters'
import { ShuttleScene } from '../../bookings/shuttle-scene'
import { StatusForm } from '../dispatch'
import type { Driver, Fleet, Vehicle, getFleet } from '../fleet'
import { driverStatuses, options, Setup, vehicleStatuses } from '../setup'
import { Metrics, NoResults, OperatorWorkspace, QueueRow, QueueRows, revealPanel, SeatLoad, Toolbar, type ServiceClock } from '../workspace'

type BoardProps = Awaited<ReturnType<typeof getFleet>> & { clock: ServiceClock }

function Assignments({ item, fleet, today }: { item: Driver | Vehicle; fleet: Fleet; today: string }) {
  const [all, setAll] = useState(false)
  const [selected, setSelected] = useState('')
  const vehicle = 'seats' in item
  const trips = fleet.trips.filter((trip) => (vehicle ? trip.vehicleId : trip.driverId) === item.id &&
    (all ? trip.date >= today : trip.date === today))
  const trip = trips.find((entry) => entry.id === selected) ?? trips[0]
  const route = fleet.routes.find((entry) => entry.id === trip?.routeId)
  return (
    <section className="ow-assignments">
      <div className="hub-row">
        <h2>Assignments</h2>
        <div className="choice-pills">
          <button aria-pressed={!all} onClick={() => setAll(false)}>Today</button>
          <button aria-pressed={all} onClick={() => setAll(true)}>Today & later</button>
        </div>
      </div>
      {trip && route ? (
        <>
          <CustomSelect name="assignment" label="Assignment" value={trip.id} onValueChange={setSelected}
            options={trips.map((entry) => ({ value: entry.id, label: formatTime(entry.time) + ' · ' + (entry.date === today ? 'Today' : formatDate(entry.date)) + ' · ' + entry.status.replaceAll('_', ' ') }))} />
          <div className="ow-itinerary">
            <h3>{route.name}</h3>
            <p>{vehicle ? trip.driver : trip.vehicle}</p>
            <div className="station-pair"><span>{route.origin}</span><span>{route.destination}</span></div>
          </div>
          {trip.seats != null && trip.reserved != null && <SeatLoad total={trip.seats} reserved={trip.reserved} />}
        </>
      ) : <p>{all ? 'No assignments from today onwards.' : 'No assignments today.'}</p>}
      <Link className="ow-link" href="/operator/routes">Manage routes <ArrowUpRight size={16} /></Link>
    </section>
  )
}

export function VehicleBoard({ fleet, colleges, accounts, partial, clock }: BoardProps) {
  const [drivers, setDrivers] = useState(false)
  const [status, setStatus] = useState('')
  const [order, setOrder] = useState('name')
  const [query, setQuery] = useState('')
  const [id, setId] = useState('')
  const [saved, setSaved] = useState('')
  const { vehicles } = fleet
  const active = vehicles.filter((item) => item.status === 'active')
  const verified = fleet.drivers.filter((item) => item.status === 'verified')
  const group = drivers ? (status === 'verified' ? 'verified' : '') : (status === 'active' ? 'active' : !status ? 'all' : '')
  const label = drivers ? 'drivers' : 'vehicles'
  const source: (Driver | Vehicle)[] = drivers ? fleet.drivers : vehicles
  const rows = source.filter((item) => {
    const text = 'seats' in item ? [item.registration, item.seats] : [item.email, item.license]
    return (!status || status === item.status) && [item.name, ...text].join(' ').toLowerCase().includes(query.trim().toLowerCase())
  }).sort((a, b) => order === 'size' && 'seats' in a && 'seats' in b ? b.seats - a.seats :
    order === 'status' ? a.status.localeCompare(b.status) : a.name.localeCompare(b.name))
  const current = rows.find((row) => row.id === id) ?? rows[0]

  function choose(showDrivers: boolean, filter = '') {
    setDrivers(showDrivers)
    setStatus(filter)
    setOrder('name')
    setQuery('')
    setId('')
    setSaved('')
  }

  return (
    <OperatorWorkspace title="Vehicles and drivers" clock={clock}
      actions={<Setup fleetOnly fleet={fleet} accounts={accounts} colleges={colleges} today={clock.date} />}>
      {partial && <p role="alert">Some fleet records are unavailable. Refresh before making changes.</p>}
      <Metrics selected={group} items={[
        { id: 'all', name: 'Fleet seats', count: vehicles.reduce((sum, item) => sum + item.seats, 0), Icon: Armchair },
        { id: 'active', name: 'Active vehicles', count: active.length, Icon: BusFront },
        { id: 'verified', name: 'Verified drivers', count: verified.length, Icon: ShieldCheck },
      ]} onSelect={(value) => choose(value === 'verified', value === 'all' ? '' : value)} />
      <Toolbar label={'Search ' + label} placeholder={drivers ? 'Driver, email or license' : 'Vehicle or registration'} value={query} onChange={setQuery}>
        <CustomSelect name="status" label="Filter status" value={status} onValueChange={setStatus}
          options={[{ value: '', label: 'All statuses' }, ...options(drivers ? driverStatuses : vehicleStatuses)]} />
        <CustomSelect name="order" label={'Sort ' + label} value={order} onValueChange={setOrder}
          options={[{ value: 'name', label: 'Name A–Z' }, { value: 'status', label: 'Status' }, ...drivers ? [] : [{ value: 'size', label: 'Largest capacity' }]]} />
      </Toolbar>
      {saved && <p className="ow-feedback" role="status">{saved}</p>}
      <div className="ow-grid">
        <section className="hub-panel ow-list" id="vehicles" aria-label="Fleet records">
          <div className="hub-row">
            <h2>Fleet</h2>
            <div className="choice-pills">
              <button aria-pressed={!drivers} onClick={() => choose(false)}>Vehicles ({vehicles.length})</button>
              <button aria-pressed={drivers} onClick={() => choose(true)}>Drivers ({fleet.drivers.length})</button>
            </div>
          </div>
          <QueueRows>
            {rows.map((item) => (
              <QueueRow key={item.id} active={current.id === item.id} icon={'seats' in item ? <BusFront size={20} /> : <ContactRound size={20} />}
                name={item.name} detail={'seats' in item ? item.registration : item.email}
                onClick={() => { setId(item.id); revealPanel('fleet-item') }}>
                <span>{'seats' in item ? item.seats + ' seats' : item.license}</span><span className="ow-badge" data-tone={item.status}>{item.status}</span>
              </QueueRow>
            ))}
          </QueueRows>
          {!rows.length && <NoResults label={label} reset={() => choose(drivers)} />}
        </section>
        {current ? (
          <section className="hub-panel ow-detail" id="fleet-item" tabIndex={-1} aria-label="Fleet details">
            <div className="shift-banner">
              <span>{current.status}</span>
              <h3>{current.name}</h3>
              <p>{'seats' in current ? current.registration + ' · ' + current.seats + ' seats' : current.license}</p>
              <ShuttleScene />
            </div>
            {'email' in current && <p>{current.email}</p>}
            <div className="ow-update">
              <h3>{drivers ? 'Driver verification' : 'Service status'}</h3>
              <StatusForm key={current.id + current.status} vehicle={!drivers} id={current.id} value={current.status}
                onSaved={(value) => { setStatus(''); setId(current.id); setSaved(current.name + ' updated to ' + value + '.') }} />
            </div>
            <Assignments key={current.id} item={current} fleet={fleet} today={clock.date} />
          </section>
        ) : <div className="hub-panel shift-empty"><BusFront size={32} /><h3>{source.length ? 'No record selected' : 'No ' + label + ' linked'}</h3>
          <p>{source.length ? 'Try another name or status.' : drivers ? 'Link a driver to review verification.' : 'Add your first vehicle to get started.'}</p>
        </div>}
      </div>
    </OperatorWorkspace>
  )
}
