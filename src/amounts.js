import { addDays } from './dates'

// "10 units", or just "10" when the habit has no unit.
export const amountText = (amount, unit) => (unit ? `${amount} ${unit}` : String(amount))

// Reads what was typed in the amount box.
// Returns { amount } (null when the box is empty) or { error } to show.
// Commas are refused on purpose: "1,5" and "1,500" are too easy to misread.
export function readAmount(text) {
  const clean = text.trim()
  if (!clean) return { amount: null }
  if (!/^(\d{1,6}(\.\d{1,2})?|\.\d{1,2})$/.test(clean)) {
    return { error: 'Please enter the amount as a number, like 10 or 12.5.' }
  }
  return { amount: Number(clean) }
}

// Groups a habit's amounts into runs of the same amount on back-to-back days,
// newest first. A missed day or a different amount starts a new run.
// Example: [{ amount: 12, from: '2026-12-04', to: '2026-12-04', days: 1 },
//           { amount: 10, from: '2026-12-01', to: '2026-12-03', days: 3 }]
export function amountRuns(habitId, amounts, lastDay) {
  const prefix = `${habitId}|`
  const days = Object.keys(amounts)
    .filter((key) => key.startsWith(prefix) && amounts[key] != null)
    .map((key) => key.slice(prefix.length))
    .filter((day) => day <= lastDay)
    .sort()

  const runs = []
  for (const day of days) {
    const amount = amounts[prefix + day]
    const run = runs[0]
    if (run && run.amount === amount && addDays(run.to, 1) === day) {
      run.to = day
      run.days += 1
    } else {
      runs.unshift({ amount, from: day, to: day, days: 1 })
    }
  }
  return runs
}
