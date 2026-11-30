import { useState } from 'react'
import HabitForm from './HabitForm'

// One habit in the active list: its name, today's check-off, and its percentage.
// onMove (only in "My order"): { up, down }, each a function or null at the top/bottom.
export default function HabitRow({ habit, count, stats, windowLabel, notStarted, onSetCount, onEdit, onRemove, onMove }) {
  const [editing, setEditing] = useState(false)
  const times = habit.times_per_day
  const done = count >= times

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

      {notStarted ? (
        <p className="muted small">This habit started after this day.</p>
      ) : times === 1 ? (
        <button
          type="button"
          className={`check${done ? ' checked' : ''}`}
          onClick={() => onSetCount(done ? 0 : 1)}
          aria-pressed={done}
        >
          {done ? '✓ Done' : 'Mark done'}
        </button>
      ) : (
        <div className="counter">
          <button
            type="button"
            className="quiet round"
            onClick={() => onSetCount(count - 1)}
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
            onClick={() => onSetCount(count + 1)}
            disabled={count >= times}
            aria-label={`One more for ${habit.name}`}
          >
            +
          </button>
        </div>
      )}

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
