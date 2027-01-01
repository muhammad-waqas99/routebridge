'use client'

import { memo, useCallback, useState } from 'react'
import { ArrowLeft, BusFront, ChevronLeft, ChevronRight, LocateFixed, MapPin, Maximize2, Minimize2, Plus } from 'lucide-react'
import { RouteMapLoader } from '@/components/maps/route-map-loader'
import type { RouteMapControls } from '@/components/maps/route-map'
import { formatDate, formatTime } from '@/lib/formatters'
import type { ManagedRoute } from './managed-routes'
import type { EditorKind } from './route-editor'

const RouteMap = memo(RouteMapLoader)

type InspectorProps = {
  route: ManagedRoute
  today: string
  tripsOpen: boolean
  onTab: (trips: boolean) => void
  onEdit?: (kind: EditorKind) => void
  back: () => void
  step: (direction: number) => void
  count: number
}

function Departures({ route, today }: Pick<InspectorProps, 'route' | 'today'>) {
  return (
    <ul className="mr-trips">
      {route.trips.map((trip) => (
        <li key={trip.id}>
          <BusFront size={19} />
          <div>
            <strong>{formatTime(trip.time)} · {trip.date === today ? 'Today' : formatDate(trip.date)}</strong>
            <p>{trip.vehicle ?? 'Vehicle unavailable'}{trip.available != null && ' · ' + trip.available + ' of ' + trip.seats + ' seats free'}</p>
          </div>
          <span className="op-status">{trip.status.replaceAll('_', ' ')}</span>
        </li>
      ))}
      {!route.trips.length && <li>No trips scheduled from today onwards.</li>}
    </ul>
  )
}

export function RouteInspector({ route, today, tripsOpen, onTab, onEdit, back, step, count }: InspectorProps) {
  const [map, setMap] = useState<RouteMapControls | null>(null)
  const [expanded, setExpanded] = useState(false)
  const [selected, setSelected] = useState('')
  const selectMarker = useCallback((id: string) => {
    setSelected(id)
    if (id) onTab(false)
  }, [onTab])
  const stop = route.stops.find((item) => item.id === selected)
  const mapped = route.stops.filter((item) => item.latitude != null && item.longitude != null)
  function focus(item: ManagedRoute['stops'][number]) {
    if (selected === item.id) {
      map?.fit()
      setSelected('')
    } else {
      if (item.latitude == null || item.longitude == null) map?.fit()
      else map?.focusStop(item.id)
      setSelected(item.id)
    }
  }

  return (
    <section className="finder-preview mr-preview" aria-label="Route map and schedule" id="managed-preview" tabIndex={-1}>
      <div className="mr-navigation">
        <button onClick={back}><ArrowLeft size={17} /> All results</button>
        <div className="shift-step">
          <button aria-label="Previous route" disabled={count < 2} onClick={() => step(-1)}><ChevronLeft size={17} /></button>
          <button aria-label="Next route" disabled={count < 2} onClick={() => step(1)}><ChevronRight size={17} /></button>
        </div>
      </div>
      <div className="preview-heading-row">
        <div aria-live="polite">
          <h2>{route.name}</h2>
          <p>{onEdit ? route.college : route.operator ?? route.college} · {route.duration} min</p>
        </div>
        <button aria-label="Fit route on map" title="Fit route on map" disabled={!map}
          onClick={() => { map?.fit(); setSelected('') }}><LocateFixed size={18} /></button>
        <button aria-label={expanded ? 'Collapse map' : 'Expand map'} aria-expanded={expanded} disabled={!map}
          onClick={() => { map?.fit(); setExpanded(!expanded) }}>
          {expanded ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
        </button>
      </div>
      {mapped.length ? (
        <div className="finder-map" data-expanded={expanded}>
          <RouteMap fitContainer stops={route.stops} geometry={route.geometry} onMapReady={setMap} onStopChange={selectMarker} />
        </div>
      ) : (
        <div className="mr-blank-map">
          <MapPin size={26} />
          <p>{route.stops.length ? 'No stop coordinates available.' : onEdit ? 'Add a stop with coordinates to start the map.' : 'No stops published yet.'}</p>
        </div>
      )}
      <div className="mr-map-note" role="status">
        <MapPin size={15} />
        {stop ? stop.name + ' · ' + (stop.latitude == null || stop.longitude == null ? 'No coordinates' : formatTime(stop.scheduledArrivalTime)) :
          mapped.length + ' of ' + route.stops.length + ' stops mapped'}
      </div>
      <div className="mr-switch">
        <div className="choice-pills">
          <button aria-pressed={!tripsOpen} onClick={() => onTab(false)}>Stops ({route.stops.length})</button>
          <button aria-pressed={tripsOpen} onClick={() => onTab(true)}>Trips ({route.trips.length})</button>
        </div>
        {!tripsOpen && onEdit && <button onClick={() => onEdit('stop')}><Plus size={16} /> Add stop</button>}
      </div>
      {tripsOpen ? <Departures route={route} today={today} /> : (
        <ol className="finder-stops">
          {route.stops.map((item) => (
            <li key={item.id}>
              <button aria-pressed={selected === item.id} onClick={() => focus(item)}>
                <span>{item.sequenceNumber}</span>
                <strong>{item.name}{(item.latitude == null || item.longitude == null) && <small>Not mapped</small>}</strong>
                <time>{formatTime(item.scheduledArrivalTime)}</time>
                <MapPin size={15} />
              </button>
            </li>
          ))}
          {!route.stops.length && <li>No stops scheduled.</li>}
        </ol>
      )}
      <div className="mr-footer">
        <span>{route.fare == null ? 'Fare not listed' : 'PKR ' + route.fare.toLocaleString('en-PK')}</span>
        {!onEdit ? <span className="op-status">{route.status}</span> : route.status === 'active' ? (
          <button className="btn" onClick={() => onEdit('trip')}><Plus size={16} /> Schedule trip</button>
        ) : <span>Inactive route</span>}
      </div>
    </section>
  )
}
