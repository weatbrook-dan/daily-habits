import { amountText } from './amounts'
import { shortDate } from './dates'

// How many runs to list.
const MAX_RUNS = 20

// "Past amounts": each amount, the dates it was logged, and for how many days in a row.
export default function AmountHistory({ runs, unit }) {
  if (runs.length === 0) return null
  return (
    <details className="amount-history">
      <summary>Past amounts</summary>
      <ul>
        {runs.slice(0, MAX_RUNS).map((run) => (
          <li key={run.from}>
            <strong>{amountText(run.amount, unit)}</strong>
            <span className="muted small">
              {run.days === 1
                ? `${shortDate(run.from)} · 1 day`
                : `${shortDate(run.from)} to ${shortDate(run.to)} · ${run.days} days`}
            </span>
          </li>
        ))}
      </ul>
    </details>
  )
}
