'use client'

import { ArrowUpRight, BusFront, ChevronUp, LocateFixed, MapPin, Maximize2, Minimize2, Pencil, Plus, ShieldCheck } from 'lucide-react'
import Link from 'next/link'
import { memo, useState } from 'react'
import type { RouteMapControls } from '@/components/maps/route-map'
import { RouteMapLoader } from '@/components/maps/route-map-loader'
import { formatTime } from '@/lib/formatters'
import type { Editor } from '../admin/public-transport/service-editor'
import { revealPanel } from '../operator/workspace'
import type { PublicService, PublicStop } from './services'

const RouteMap = memo(RouteMapLoader)

export function fareLabel({ fareMin, fareMax }: PublicService) {
  if (fareMin == null) return fareMax == null ? 'Fare unavailable' : 'Up to PKR ' + fareMax
  if (fareMax == null) return 'From PKR ' + fareMin
  return 'PKR ' + fareMin + (fareMin === fareMax ? '' : '–' + fareMax)
}

export function ServiceFacts({ route }: { route: PublicService }) {
  return (
    <dl className="pt-facts">
      <div><dt>Fare</dt><dd>{fareLabel(route)}</dd></div>
      <div><dt>Avg. wait</dt><dd>{route.wait} min</dd></div>
      <div><dt>Transfers</dt><dd>{route.transfers || 'Direct'}</dd></div>
      <div><dt>Crowd</dt><dd>{route.crowd}</dd></div>
    </dl>
  )
}

type DetailProps = { canManage: boolean; route: PublicService; edit?: (editor: Editor) => void }

export function ServiceDetail({ route, edit, canManage }: DetailProps) {
  const [map, setMap] = useState<RouteMapControls | null>(null)
  const [expanded, setExpanded] = useState(false)
  const [selected, select] = useState('')
  const stop = route.stops.find((item) => item.id === selected)
  const mapped = route.stops.filter((item) => item.latitude != null && item.longitude != null)
  const hasMap = !!mapped.length || route.geometry.length > 1
  const active = route.status === 'active'

  function focus(item: PublicStop) {
    if (item.id === selected || item.latitude == null || item.longitude == null) map?.fit()
    else map?.focusStop(item.id)
    select(item.id === selected ? '' : item.id)
  }

  return (
    <section className="hub-panel mr-preview" aria-label="Service details" id="service-details" tabIndex={-1}>
      <div className="preview-heading-row">
        <div aria-live="polite">
          <h2>{route.name}</h2>
          <p>{route.provider} · {route.mode}</p>
        </div>
        {hasMap && <>
          <button aria-label="Fit route on map" disabled={!map} onClick={() => { map?.fit(); select('') }}>
            <LocateFixed size={18} />
          </button>
          <button aria-label={expanded ? 'Collapse map' : 'Expand map'} aria-expanded={expanded} disabled={!map}
            onClick={() => { map?.fit(); setExpanded(!expanded) }}>
            {expanded ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
          </button>
        </>}
      </div>
      {hasMap ? <>
        <div className="finder-map" data-expanded={expanded}>
          <RouteMap fitContainer startLabel="Service origin" stops={route.stops} geometry={route.geometry}
            onMapReady={setMap} onStopChange={select} />
        </div>
        <div className="mr-map-note" role="status">
          <MapPin size={16} />
          {stop ? stop.name + (stop.latitude == null ? ' · No coordinates' : ' · ' + formatTime(stop.scheduledArrivalTime)) :
            mapped.length + ' of ' + route.stops.length + ' stops mapped'}
        </div>
      </> : <div className="mr-blank-map"><MapPin size={25} />
        <p>{edit ? 'Add stop coordinates to display this route.' : 'Map coordinates unavailable.'}</p></div>}
      {!edit && <ServiceFacts route={route} />}
      <div className="mr-switch">
        <h3>Stops ({route.stops.length})</h3>
        {edit && <button onClick={() => edit({ kind: 'stop', route })}><Plus size={16} />Add stop</button>}
      </div>
      <ol className="finder-stops">
        {route.stops.map((item) => (
          <li key={item.id}>
            <button aria-pressed={item.id === selected} onClick={() => focus(item)}>
              <span>{item.sequenceNumber}</span>
              <strong>{item.name}
                {item.walk != null && <small>{item.walk} min walk</small>}
                {item.latitude == null && <small>Not mapped</small>}
              </strong>
              <time>{item.scheduledArrivalTime ? formatTime(item.scheduledArrivalTime) : 'No ETA'}</time>
            </button>
            {edit && <button aria-label={'Edit stop ' + item.name} onClick={() => edit({ kind: 'stop', route, stop: item })}>
              <Pencil size={16} />
            </button>}
          </li>
        ))}
        {!route.stops.length && <li>No stops published yet.</li>}
      </ol>
      {route.serviceNotes && <p className="pt-note"><BusFront size={17} />{route.serviceNotes}</p>}
      {route.safetyNotes && <p className="pt-note"><ShieldCheck size={17} />{route.safetyNotes}</p>}
      <div className="mr-footer">
        <button onClick={() => revealPanel('service-list')}><ChevronUp size={16} />Route list</button>
        {edit ? <>
          <button onClick={() => edit({ kind: 'route', route })}>Edit route</button>
          <button className="btn" onClick={() => edit({ kind: 'status', route })}>{active ? 'Deactivate route' : 'Activate route'}</button>
        </> : canManage && <Link className="ow-link" href={'/admin/public-transport?routeId=' + route.id}>Manage route <ArrowUpRight size={16} /></Link>}
      </div>
    </section>
  )
}
