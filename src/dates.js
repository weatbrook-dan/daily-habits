// Calendar days are stored as text like "2026-11-28", using the phone's own
// time zone, so "today" always means today where you are.

const pad = (n) => String(n).padStart(2, '0')

export function dayKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function todayKey() {
  return dayKey(new Date())
}

// Turns "2026-11-28" into a date at noon (noon avoids daylight-saving surprises).
function fromKey(key) {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d, 12)
}

// addDays("2026-11-28", -1) -> "2026-11-27"
export function addDays(key, n) {
  const date = fromKey(key)
  date.setDate(date.getDate() + n)
  return dayKey(date)
}

// "Today", "Yesterday", or something like "Wed, Nov 25"
export function dayLabel(key, today) {
  if (key === today) return 'Today'
  if (key === addDays(today, -1)) return 'Yesterday'
  return shortDate(key, { weekday: 'short' })
}

// "Nov 25" (or "Nov 25, 2025" when it's not this year)
export function shortDate(key, extra = {}) {
  const date = fromKey(key)
  const sameYear = date.getFullYear() === new Date().getFullYear()
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
    ...extra,
  })
}
