const serviceFormatter = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Karachi',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

export function getServiceClock(now = new Date()) {
  const parts = Object.fromEntries(serviceFormatter.formatToParts(now).map(({ type, value }) => [type, value]))
  const date = `${parts.year}-${parts.month}-${parts.day}`
  const time = `${parts.hour}:${parts.minute}`
  const demoTime = process.env.ROUTEBRIDGE_DATA_MODE !== 'supabase'
    ? process.env.ROUTEBRIDGE_DEMO_TIME
    : undefined
  const simulated = Boolean(demoTime && /^([01]\d|2[0-3]):[0-5]\d$/.test(demoTime))
  return { date, time: simulated && demoTime ? demoTime : time, simulated }
}

export function canReserveTrip(
  trip: { service_date?: string; departure_time?: string; status?: string },
  clock = getServiceClock(),
) {
  return trip.service_date === clock.date
    && (trip.status === 'scheduled' || trip.status === 'boarding')
    && Boolean(trip.departure_time && /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(trip.departure_time)
      && trip.departure_time.slice(0, 5) > clock.time)
}
