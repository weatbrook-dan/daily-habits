import { useState } from 'react'

// The form for adding a new habit or changing an existing one.
// onSave({ name, times_per_day }) should return '' on success or an error message.
export default function HabitForm({ habit, onSave, onCancel, saveLabel = 'Save' }) {
  const [name, setName] = useState(habit?.name ?? '')
  const [times, setTimes] = useState(String(habit?.times_per_day ?? 1))
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function submit(event) {
    event.preventDefault()
    const cleanName = name.trim()
    const count = Number(times)
    if (!cleanName) return setMessage('Please give the habit a name.')
    if (!Number.isInteger(count) || count < 1 || count > 24) {
      return setMessage('Times per day must be a whole number from 1 to 24.')
    }
    setBusy(true)
    setMessage('')
    const problem = await onSave({ name: cleanName, times_per_day: count })
    setBusy(false)
    if (problem) {
      setMessage(problem)
    } else if (!habit) {
      // Clear the form after adding, ready for the next habit.
      setName('')
      setTimes('1')
    }
  }

  return (
    <form className="form" onSubmit={submit}>
      <label>
        Habit
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Read 10 pages, Take medicine"
          maxLength={100}
          autoFocus={Boolean(habit)}
          required
        />
      </label>
      <label>
        Times per day
        <div className="inline">
          <input
            type="number"
            inputMode="numeric"
            min="1"
            max="24"
            value={times}
            onChange={(e) => setTimes(e.target.value)}
            className="times-input"
            required
          />
          <span className="hint">1 for once a day, 4 for something like medicine 4 times a day</span>
        </div>
      </label>
      <div className="inline">
        <button type="submit" disabled={busy}>
          {busy ? 'Saving…' : saveLabel}
        </button>
        {onCancel && (
          <button type="button" className="quiet" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
      {message && <p className="error">{message}</p>}
    </form>
  )
}
