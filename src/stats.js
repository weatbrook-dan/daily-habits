import { addDays } from './dates'

// The choices for "which days count" in the percentage.
export const WINDOWS = [
  { key: '7', label: 'Last 7 days', days: 7 },
  { key: '30', label: 'Last 30 days', days: 30 },
  { key: 'all', label: 'Since started', days: null },
]

// How check-offs are looked up: checks["<habit id>|2026-11-28"] = times done that day.
export const checkKey = (habitId, day) => `${habitId}|${day}`

// Works out a habit's percentage for the chosen window, ending on endDay.
// Each day is worth 1. A habit done 2 of 4 times that day earns half a day.
// Example: fully done on 4 of the last 7 days = 4 / 7 = 57%.
export function habitStats(habit, checks, windowKey, endDay) {
  const window = WINDOWS.find((w) => w.key === windowKey) ?? WINDOWS[0]
  let start = habit.start_day
  if (window.days) {
    const windowStart = addDays(endDay, -(window.days - 1))
    if (windowStart > start) start = windowStart
  }
  if (start > endDay) return { days: 0, fullDays: 0, percent: null }

  const times = habit.times_per_day
  let earned = 0
  let fullDays = 0
  let days = 0
  for (let day = start; day <= endDay; day = addDays(day, 1)) {
    const done = Math.min(checks[checkKey(habit.id, day)] ?? 0, times)
    earned += done / times
    if (done >= times) fullDays += 1
    days += 1
  }
  return { days, fullDays, percent: Math.round((earned / days) * 100) }
}
