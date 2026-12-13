const pakistanTimeZone = 'Asia/Karachi'

export function formatTime(value: string | null | undefined) {
  if (!value) return 'Not scheduled'
  const [hourValue, minuteValue] = value.split(':').map(Number)
  if (Number.isNaN(hourValue) || Number.isNaN(minuteValue)) return 'Time unavailable'
  const meridiem = hourValue >= 12 ? 'PM' : 'AM'
  const hour = hourValue % 12 || 12
  return `${hour}:${String(minuteValue).padStart(2, '0')} ${meridiem}`
}

export function formatDate(value: string | null | undefined) {
  if (!value) return 'Date unavailable'
  return new Intl.DateTimeFormat('en-US', { day: '2-digit', month: 'short', year: 'numeric', timeZone: pakistanTimeZone }).format(new Date(`${value}T00:00:00`))
}

export function formatDateTime(value: string | null | undefined) {
  if (!value) return 'Time unavailable'
  return new Intl.DateTimeFormat('en-US', { day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: pakistanTimeZone }).format(new Date(value))
}
