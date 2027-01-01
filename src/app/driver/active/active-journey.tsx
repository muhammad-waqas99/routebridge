'use client'

import { ChevronLeft, ChevronRight, LocateFixed, MapPin, Maximize2, Minimize2, TriangleAlert } from 'lucide-react'
import { memo, useEffect, useRef, useState, type ReactNode } from 'react'

import { RouteMapLoader } from '@/components/maps/route-map-loader'
import type { RouteMapControls } from '@/components/maps/route-map'
import { formatTime } from '@/lib/formatters'
import type { RouteDetails } from '@/lib/supabase/routes'
import type { Assignment } from '../assignments'
import { ProgressEditor } from '../progress-editor'

const TripMap = memo(RouteMapLoader)

type JourneyProps = Pick<RouteDetails, 'stops' | 'geometry'> & {
  trip: Omit<Assignment, 'passengers' | 'manifestFailed'>
  children: ReactNode
}

function reveal(element: HTMLElement | null) {
  element?.scrollIntoView({
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    block: 'nearest',
  })
}

export function ActiveJourney({ stops, geometry, trip, children }: JourneyProps) {
  const [map, setMap] = useState<RouteMapControls | null>(null)
  const [expanded, setExpanded] = useState(false)
  const [preview, setPreview] = useState('')
  const [draft, setDraft] = useState(trip.stopId)
  const pendingStop = useRef('')
  const mapPanel = useRef<HTMLElement>(null)
  const progress = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLOListElement>(null)
  const index = Math.max(0, stops.findIndex((item) => item.id === (preview || trip.stopId)))
  const selected = stops[index]
  const canEdit = !trip.progressFailed && !['completed', 'cancelled'].includes(trip.status)

  useEffect(() => {
    const container = list.current
    const row = container?.children[index]
    if (!container || !row) return
    const bounds = container.getBoundingClientRect()
    const item = row.getBoundingClientRect()
    if (item.top < bounds.top) container.scrollTop += item.top - bounds.top
    if (item.bottom > bounds.bottom) container.scrollTop += item.bottom - bounds.bottom
  }, [index])

  useEffect(() => {
    if (!map || !pendingStop.current) return
    map.focusStop(pendingStop.current)
    pendingStop.current = ''
  }, [map])

  function focus(id: string) {
    const stop = stops.find((item) => item.id === id)
    if (!map) pendingStop.current = id
    else if (stop && stop.latitude !== null && stop.longitude !== null) map.focusStop(id)
    else map.fit()
    setPreview(id)
  }

  function useStop() {
    setDraft(selected.id)
    progress.current?.querySelector<HTMLButtonElement>('#driver-stop')?.focus({ preventScroll: true })
    reveal(progress.current)
  }

  return (
    <>
      <div className="hub-grid drive-route" data-expanded={expanded}>
        <section className="hub-panel drive-map" id="trip-map" ref={mapPanel}>
          <div className="hub-row">
            <h2>Trip map</h2>
            <div className="shift-step">
              <button disabled={!map} aria-label="Fit route" title="Fit route" onClick={() => { map?.fit(); setPreview('') }}>
                <LocateFixed size={19} />
              </button>
              <button disabled={!map} aria-label={expanded ? 'Collapse map' : 'Expand map'} aria-expanded={expanded}
                onClick={() => { map?.fit(); setExpanded(!expanded) }}>
                {expanded ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
              </button>
            </div>
          </div>
          <div className="finder-map">
            <TripMap stops={stops} geometry={geometry} fitContainer onMapReady={setMap} onStopChange={setPreview} />
          </div>
          <div className="drive-caption">
            <span>{trip.originName} → {trip.destinationName}</span>
            <small>{geometry.length > 1 ? 'Scheduled route' : 'Stop locations'} · No live GPS</small>
          </div>
        </section>
        <section className="hub-panel drive-stops" aria-label="Scheduled stops">
          <div className="hub-row">
            <h2>Route stops</h2>
            <div className="shift-step">
              <button aria-label="Previous stop" disabled={!index} onClick={() => focus(stops[index - 1].id)}><ChevronLeft size={18} /></button>
              {selected ? index + 1 : 0} / {stops.length}
              <button aria-label="Next stop" disabled={index >= stops.length - 1} onClick={() => focus(stops[index + 1].id)}><ChevronRight size={18} /></button>
            </div>
          </div>
          <ol ref={list}>
            {stops.map((stop, position) => (
              <li key={stop.id}>
                <button aria-pressed={position === index} aria-current={trip.stopId === stop.id ? 'step' : undefined}
                  onClick={() => { focus(stop.id); reveal(mapPanel.current) }}>
                  <b>{stop.sequenceNumber}</b>
                  <span>{stop.name}
                    <small>{trip.stopId === stop.id ? 'Current stop' : position === 0 ? 'Origin' : position === stops.length - 1 ? 'Destination' : 'En route'}</small>
                  </span>
                  <time>{formatTime(stop.scheduledArrivalTime)}</time>
                </button>
              </li>
            ))}
          </ol>
          {!selected && <p>No scheduled stops available.</p>}
          {selected && (
            <div className="drive-preview" aria-live="polite">
              <span>
                <MapPin size={18} />
                <span>
                  {selected.name}
                  <small>
                    {selected.latitude === null || selected.longitude === null ? 'No coordinates' : 'Stop ' + selected.sequenceNumber}
                    {' · '}{formatTime(selected.scheduledArrivalTime)}
                  </small>
                </span>
              </span>
              {canEdit && <button onClick={useStop}>Use this stop</button>}
            </div>
          )}
          {!trip.progressFailed && <div className="seat-fill"><i style={{ width: trip.percent + '%' }} /></div>}
          <div className="drive-shortcuts">
            <a href="#trip-update">{trip.progressFailed ? 'Trip progress' : trip.percent + '% complete'}</a>
            <a href="#driver-report"><TriangleAlert size={16} />Report issue</a>
          </div>
        </section>
      </div>
      <div className="hub-grid">
        <div ref={progress} id="trip-update">
          <ProgressEditor trip={trip} selection={{ value: draft, onChange: (id) => { setDraft(id); focus(id) } }} />
        </div>
        {children}
      </div>
    </>
  )
}
