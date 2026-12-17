import { useState } from 'react'
import { amountText, readAmount } from './amounts'
import { shortDate } from './dates'
import AmountHistory from './AmountHistory'
import HabitForm from './HabitForm'

// One habit in the active list: its name, today's check-off, and its percentage.
// onMove (only in "My order"): { up, down }, each a function or null at the top/bottom.
// onSave(count, amount) saves the check-off. amount is what's saved for this day (or null),
// and runs are the amounts logged up to this day (see amountRuns).
export default function HabitRow({
  habit, count, amount, runs, viewDay, stats, windowLabel, notStarted, onSave, onEdit, onRemove, onMove,
}) {
  const [editing, setEditing] = useState(false)
  const [amountBox, setAmountBox] = useState(amount === null ? '' : String(amount))
  const [amountError, setAmountError] = useState('')
  const times = habit.times_per_day
  const done = count >= times
  const unit = habit.amount_unit
  const typed = readAmount(amountBox)
  const unsaved = count > 0 && (typed.error || typed.amount !== amount)
  const lastRun = runs[0]

  // The button spells out the amount, so you can see exactly what gets logged.
  const buttonAmount = habit.track_amount ? (done ? amount : typed.amount) : null
  const doneLabel =
    (done ? '✓ Done' : 'Mark done') +
    (buttonAmount == null ? '' : `: ${amountText(buttonAmount, unit)}`)

  // Checks off (or undoes) and saves whatever is in the amount box with it.
  function setCount(wanted) {
    if (!habit.track_amount) return onSave(wanted, amount)
    if (wanted > 0 && typed.error) return setAmountError(typed.error)
    setAmountError('')
    onSave(wanted, typed.amount ?? null)
  }

  if (editing) {
    return (
      <li className="card habit">
        <HabitForm
          habit={habit}
          onSave={async (changes) => {
            const problem = await onEdit(changes)
            if (!problem) setEditing(false)
            return problem
          }}
          onCancel={() => setEditing(false)}
        />
      </li>
    )
  }

  return (
    <li className={`card habit${done ? ' done' : ''}`}>
      <div className="habit-top">
        <div>
          <strong className="habit-name">{habit.name}</strong>
          <div className="muted small">
            {times === 1 ? 'Once a day' : `${times} times a day`}
          </div>
        </div>
        <Percent stats={stats} windowLabel={windowLabel} />
      </div>

      {habit.track_amount && !notStarted && (
        <div className="amount">
          <label>
            {times === 1 ? 'Amount' : 'Amount each time'}
            <div className="inline">
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                className="amount-input"
                value={amountBox}
                onChange={(e) => {
                  setAmountBox(e.target.value)
                  setAmountError('')
                }}
                aria-label={`Amount for ${habit.name}`}
              />
              {unit && <span>{unit}</span>}
              {unsaved && (
                <button type="button" onClick={() => setCount(count)}>
                  Save amount
                </button>
              )}
              {count === 0 && !amountBox && lastRun && (
                <button
                  type="button"
                  className="quiet"
                  onClick={() => setAmountBox(String(lastRun.amount))}
                >
                  Use {amountText(lastRun.amount, unit)}
                </button>
              )}
            </div>
          </label>
          {amountError && <p className="error small">{amountError}</p>}
          {count > 0 && amount === null && (
            <p className="muted small">No amount logged for this day.</p>
          )}
          {lastRun && (
            <p className="muted small">
              {lastRun.to === viewDay ? 'Logged' : `Last logged ${shortDate(lastRun.to)}`}:{' '}
              <strong>{amountText(lastRun.amount, unit)}</strong>
              {lastRun.days === 1 ? ', day 1 at this amount' : `, ${lastRun.days} days in a row`}
            </p>
          )}
        </div>
      )}

      {notStarted ? (
        <p className="muted small">This habit started after this day.</p>
      ) : times === 1 ? (
        <button
          type="button"
          className={`check${done ? ' checked' : ''}`}
          onClick={() => setCount(done ? 0 : 1)}
          aria-pressed={done}
        >
          {doneLabel}
        </button>
      ) : (
        <div className="counter">
          <button
            type="button"
            className="quiet round"
            onClick={() => setCount(count - 1)}
            disabled={count <= 0}
            aria-label={`One less for ${habit.name}`}
          >
            −
          </button>
          <div className="dots" aria-label={`${Math.min(count, times)} of ${times} done`}>
            {Array.from({ length: times }, (_, i) => (
              <span key={i} className={`dot${i < count ? ' filled' : ''}`} />
            ))}
            <span className="count-text">
              {Math.min(count, times)} / {times}
            </span>
          </div>
          <button
            type="button"
            className="round"
            onClick={() => setCount(count + 1)}
            disabled={count >= times}
            aria-label={`One more for ${habit.name}`}
          >
            +
          </button>
        </div>
      )}

      {habit.track_amount && <AmountHistory runs={runs} unit={unit} />}

      <div className="row-actions">
        <button type="button" className="link" onClick={() => setEditing(true)}>
          Edit
        </button>
        <button type="button" className="link" onClick={onRemove}>
          Stop tracking
        </button>
        {onMove && (
          <div className="move">
            <button
              type="button"
              className="quiet small-round"
              onClick={onMove.up}
              disabled={!onMove.up}
              aria-label={`Move ${habit.name} up`}
            >
              ▲
            </button>
            <button
              type="button"
              className="quiet small-round"
              onClick={onMove.down}
              disabled={!onMove.down}
              aria-label={`Move ${habit.name} down`}
            >
              ▼
            </button>
          </div>
        )}
      </div>
    </li>
  )
}

// The percentage badge, e.g. "57%" with "4 of 7 days" underneath.
export function Percent({ stats, windowLabel }) {
  if (stats.percent === null) return <div className="percent muted">—</div>
  return (
    <div className="percent" title={windowLabel}>
      <span className="percent-number">{stats.percent}%</span>
      <span className="muted small">
        {stats.fullDays} of {stats.days} {stats.days === 1 ? 'day' : 'days'}
      </span>
    </div>
  )
}
