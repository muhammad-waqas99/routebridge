import { Minus, Plus } from 'lucide-react'
import { useState, useTransition, type FormEvent } from 'react'

import { updateTripProgressAction } from '@/app/actions/operations'
import { CustomSelect } from '@/components/ui/custom-select'
import { formatTime } from '@/lib/formatters'
import type { Assignment } from './assignments'

type ProgressProps = {
  trip: Omit<Assignment, 'passengers' | 'manifestFailed'>
  selection?: { value: string; onChange: (id: string) => void }
}

function EditProgress({ trip, selection }: ProgressProps) {
  const [percent, setPercent] = useState(String(trip.percent))
  const [delay, setDelay] = useState(String(trip.delay))
  const [localStop, setLocalStop] = useState(trip.stopId)
  const stop = selection?.value ?? localStop
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [pending, start] = useTransition()
  const changed = stop !== trip.stopId || percent !== String(trip.percent) || delay !== String(trip.delay)
  const position = Math.max(0, Math.min(100, Number(percent)))

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const data = new FormData(event.currentTarget)
    setError('')
    setSaved(false)
    start(async () => {
      try {
        const failure = await updateTripProgressAction(data)
        if (failure) setError(failure)
        else setSaved(true)
      } catch {
        setError('Unable to confirm the update. Refresh to check the saved trip.')
      }
    })
  }

  return (
    <form onSubmit={submit} aria-busy={pending}>
      <input name="tripId" type="hidden" value={trip.tripId} />
      <fieldset disabled={pending}>
        <div className="shift-range">
          <label htmlFor="driver-percent">Progress (%)</label>
          <input type="range" min="0" max="100" aria-label="Adjust trip progress" value={position}
            style={{ backgroundSize: position + '% 100%' }} onChange={(event) => setPercent(event.target.value)} />
          <input type="number" id="driver-percent" aria-label="Trip progress percent" name="progressPercent" required
            min="0" max="100" value={percent} onChange={(event) => setPercent(event.target.value)} />
        </div>
        <div className="shift-fields">
          <div>
            <label htmlFor="driver-stop">Current stop</label>
            <CustomSelect id="driver-stop" name="stopId" label="Current stop" value={stop} onValueChange={selection?.onChange ?? setLocalStop}
              options={[
                { value: '', label: 'No stop selected' },
                ...trip.stops.map((item, i) => ({ value: item.id, label: (i + 1) + '. ' + item.name })),
              ]} />
          </div>
          <div>
            <label htmlFor="driver-delay">Delay (min)</label>
            <div className="shift-delay">
              <button type="button" aria-label="Reduce delay by 5 minutes" disabled={Number(delay) <= 0}
                onClick={() => setDelay(String(Math.max(0, Number(delay) - 5)))}><Minus size={17} /></button>
              <input type="number" id="driver-delay" aria-label="Delay in minutes" name="delayMinutes" min="0" max="600" required
                value={delay} onChange={(event) => setDelay(event.target.value)} />
              <button type="button" aria-label="Add 5 minutes delay" disabled={Number(delay) >= 600}
                onClick={() => setDelay(String(Math.min(600, Number(delay) + 5)))}><Plus size={17} /></button>
            </div>
          </div>
        </div>
      </fieldset>
      <div className="hub-row">
        <p role="status">{changed ? 'Unsaved changes' : saved ? 'Progress saved' : 'Simulated location'}</p>
        <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? 'Saving…' : 'Update progress'}</button>
      </div>
      {error && <p role="alert">{error}</p>}
    </form>
  )
}

export function ProgressEditor({ trip, selection }: ProgressProps) {
  const closed = ['completed', 'cancelled'].includes(trip.status)
  const currentStop = trip.stops.find((item) => item.id === trip.stopId)
  return (
    <section className="hub-panel shift-progress" aria-label="Trip progress">
      <div className="hub-row"><h2>Trip progress</h2><span>{formatTime(trip.departureTime)}</span></div>
      <p>{trip.routeName}</p>
      {trip.progressFailed ? <p role="alert">Progress unavailable. Refresh before updating.</p> : (
        <>
          <div className="shift-saved">
            Progress {trip.percent}% · Delay {trip.delay} minutes
            {currentStop && <span>{currentStop.name}</span>}
          </div>
          {closed ? <p>This trip is {trip.status}. Progress updates are closed.</p> : <EditProgress trip={trip} selection={selection} />}
        </>
      )}
    </section>
  )
}
