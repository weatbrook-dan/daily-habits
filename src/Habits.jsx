import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'
import { addDays, dayKey, dayLabel, shortDate, todayKey } from './dates'
import { WINDOWS, checkKey, habitStats } from './stats'
import { amountRuns } from './amounts'
import AmountHistory from './AmountHistory'
import HabitForm from './HabitForm'
import HabitRow, { Percent } from './HabitRow'
import ShareApp from './ShareApp'

// The ways the active list can be sorted.
const SORTS = [
  { key: 'custom', label: 'My order' },
  { key: 'name', label: 'Name' },
  { key: 'times', label: 'Times per day' },
  { key: 'progress', label: 'Progress that day' },
  { key: 'percent', label: 'Percent complete' },
  { key: 'start', label: 'Date started' },
]

// How far back you can go to fix a missed check-off.
const MAX_DAYS_BACK = 30

// The calendar day a habit was moved to History.
const stoppedDay = (habit, today) =>
  habit.deactivated_at ? dayKey(new Date(habit.deactivated_at)) : today

// Remembers small choices (sort order, percentage window) on this phone/computer.
function useSaved(name, initial) {
  const [value, setValue] = useState(() => localStorage.getItem(name) ?? initial)
  useEffect(() => localStorage.setItem(name, value), [name, value])
  return [value, setValue]
}

export default function Habits({ session }) {
  const [habits, setHabits] = useState([])
  const [checks, setChecks] = useState({})
  // Logged amounts, looked up the same way as checks (only days that have one).
  const [amounts, setAmounts] = useState({})
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [today, setToday] = useState(todayKey())
  const [daysBack, setDaysBack] = useState(0)
  const [sortBy, setSortBy] = useSaved('habits.sortBy', 'custom')
  const [sortDir, setSortDir] = useSaved('habits.sortDir', 'asc')
  const [windowKey, setWindowKey] = useSaved('habits.window', '7')
  const [adding, setAdding] = useState(false)

  // Check-off saves for the same habit and day go one at a time, newest value last,
  // so quick taps can't arrive out of order.
  const saveQueue = useRef({})
  const latest = useRef({})

  // Notice when the day changes (for example, the app stays open past midnight).
  useEffect(() => {
    const tick = () => setToday(todayKey())
    const timer = setInterval(tick, 60_000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    async function load() {
      const { data: rows, error } = await supabase
        .from('habits')
        .select('*')
        .order('created_at')
      if (cancelled) return
      if (error) {
        setMessage(error.message)
        setLoading(false)
        return
      }

      // The database hands back at most 1000 check-offs at a time, so ask in pages.
      const found = {}
      const foundAmounts = {}
      for (let from = 0; ; from += 1000) {
        const { data, error: checkError } = await supabase
          .from('habit_checks')
          .select('habit_id, day, count, amount')
          .order('habit_id')
          .order('day')
          .range(from, from + 999)
        if (cancelled) return
        if (checkError) {
          setMessage(checkError.message)
          break
        }
        for (const c of data) {
          found[checkKey(c.habit_id, c.day)] = c.count
          if (c.amount !== null) foundAmounts[checkKey(c.habit_id, c.day)] = Number(c.amount)
        }
        if (data.length < 1000) break
      }
      setHabits(rows)
      setChecks(found)
      setAmounts(foundAmounts)
      setLoading(false)
    }
    load()
    return () => {
      cancelled = true
    }
  }, [])

  const viewDay = addDays(today, -daysBack)
  const windowLabel = WINDOWS.find((w) => w.key === windowKey)?.label ?? ''

  // New and re-activated habits go to the bottom of "My order".
  const nextPosition = () => Math.max(0, ...habits.map((h) => h.position ?? 0)) + 1

  async function addHabit(details) {
    const { data, error } = await supabase
      .from('habits')
      .insert({ ...details, start_day: today, position: nextPosition() })
      .select()
      .single()
    if (error) return error.message
    setHabits((list) => [...list, data])
    setAdding(false)
    return ''
  }

  async function updateHabit(id, changes) {
    const { data, error } = await supabase
      .from('habits')
      .update(changes)
      .eq('id', id)
      .select()
      .single()
    if (error) return error.message
    setHabits((list) => list.map((h) => (h.id === id ? data : h)))
    return ''
  }

  async function stopTracking(habit) {
    const problem = await updateHabit(habit.id, {
      active: false,
      deactivated_at: new Date().toISOString(),
    })
    setMessage(problem)
  }

  async function startTracking(habit) {
    const problem = await updateHabit(habit.id, {
      active: true,
      deactivated_at: null,
      position: nextPosition(),
    })
    setMessage(problem)
  }

  // Moves a habit one place up (-1) or down (+1) in "My order", then saves
  // the new numbers 1, 2, 3... for any habits whose place changed.
  // It swaps places with the next habit in the same group (still to do, or
  // finished), so finished habits dropping to the bottom never changes My order.
  async function moveHabit(habit, step) {
    const order = sorted.map((x) => x.habit)
    const group = finished(sorted.find((x) => x.habit.id === habit.id))
    const from = order.findIndex((h) => h.id === habit.id)
    let to = from + step
    while (to >= 0 && to < order.length && finished(sorted[to]) !== group) to += step
    if (from < 0 || to < 0 || to >= order.length) return
    ;[order[from], order[to]] = [order[to], order[from]]

    const changes = order
      .map((h, i) => ({ id: h.id, position: i + 1, before: h.position }))
      .filter((c) => c.position !== c.before)
    if (changes.length === 0) return

    const before = habits
    const newPosition = Object.fromEntries(changes.map((c) => [c.id, c.position]))
    setHabits((list) =>
      list.map((h) => (h.id in newPosition ? { ...h, position: newPosition[h.id] } : h)),
    )
    const results = await Promise.all(
      changes.map((c) => supabase.from('habits').update({ position: c.position }).eq('id', c.id)),
    )
    const failed = results.find((r) => r.error)
    if (failed) {
      setHabits(before)
      setMessage(`Couldn't save the new order: ${failed.error.message}`)
    } else {
      setMessage('')
    }
  }

  async function deleteForever(habit) {
    const sure = window.confirm(
      `Delete "${habit.name}" and all of its history for good? This can't be undone.`,
    )
    if (!sure) return
    const { error } = await supabase.from('habits').delete().eq('id', habit.id)
    if (error) return setMessage(error.message)
    setHabits((list) => list.filter((h) => h.id !== habit.id))
    setMessage('')
  }

  // Saves how many times a habit was done that day, and its amount (null for none).
  function saveCheck(habit, day, wanted, wantedAmount) {
    const count = Math.max(0, Math.min(wanted, habit.times_per_day))
    const amount = count === 0 ? null : wantedAmount // not done means nothing was taken
    const key = checkKey(habit.id, day)
    const before = { count: checks[key] ?? 0, amount: amounts[key] ?? null }
    const show = (c) => {
      setChecks((all) => ({ ...all, [key]: c.count }))
      setAmounts((all) => ({ ...all, [key]: c.amount }))
    }
    // Show the change right away, then save it.
    const change = { count, amount }
    show(change)
    latest.current[key] = change
    const previous = saveQueue.current[key] ?? Promise.resolve()
    saveQueue.current[key] = previous.then(async () => {
      if (latest.current[key] !== change) return // a newer tap will save instead
      const { error } = await supabase
        .from('habit_checks')
        .upsert({ habit_id: habit.id, day, count, amount, updated_at: new Date().toISOString() })
      if (error && latest.current[key] === change) {
        show(before)
        setMessage(`Couldn't save that check-off: ${error.message}`)
      }
    })
  }

  async function signOut() {
    await supabase.auth.signOut()
  }

  // Work out each habit's numbers, then sort the active list.
  const withStats = habits.map((habit) => {
    const endDay = habit.active ? today : stoppedDay(habit, today)
    const stats = habitStats(habit, checks, habit.active ? windowKey : 'all', endDay)
    const count = checks[checkKey(habit.id, viewDay)] ?? 0
    return { habit, stats, count }
  })

  const isCustom = sortBy === 'custom'
  const sortValue = {
    custom: (x) => x.habit.position ?? 0,
    name: (x) => x.habit.name.toLowerCase(),
    times: (x) => x.habit.times_per_day,
    progress: (x) => Math.min(x.count, x.habit.times_per_day) / x.habit.times_per_day,
    percent: (x) => x.stats.percent ?? -1,
    start: (x) => x.habit.start_day,
  }[sortBy] ?? ((x) => x.habit.name.toLowerCase())

  const sorted = withStats
    .filter((x) => x.habit.active)
    .sort((a, b) => {
      const va = sortValue(a)
      const vb = sortValue(b)
      const order = va < vb ? -1 : va > vb ? 1 : a.habit.name.localeCompare(b.habit.name)
      // "My order" always runs first-to-last; the other sorts can be flipped.
      return sortDir === 'asc' || isCustom ? order : -order
    })

  // Habits still to do come first; ones finished for the day drop to the bottom
  // (each group keeps the chosen sort). A habit that hadn't started yet on the
  // day you're looking at has nothing to do, so it goes with the finished ones.
  const finished = (x) => x.count >= x.habit.times_per_day || viewDay < x.habit.start_day
  const active = [...sorted.filter((x) => !finished(x)), ...sorted.filter(finished)]

  const history = withStats
    .filter((x) => !x.habit.active)
    .sort((a, b) => (b.habit.deactivated_at ?? '').localeCompare(a.habit.deactivated_at ?? ''))

  const doneCount = active.filter((x) => x.count >= x.habit.times_per_day).length
  const todoCount = active.filter((x) => !finished(x)).length

  return (
    <main>
      <header className="top">
        <div>
          <h1>Daily Habits</h1>
          <p className="subtitle">Signed in as {session.user.email}</p>
        </div>
        <button type="button" className="quiet" onClick={signOut}>
          Sign out
        </button>
      </header>

      <div className="day-bar card">
        <button
          type="button"
          className="quiet round"
          onClick={() => setDaysBack((n) => Math.min(n + 1, MAX_DAYS_BACK))}
          disabled={daysBack >= MAX_DAYS_BACK}
          aria-label="Previous day"
        >
          ‹
        </button>
        <div className="day-text">
          <strong>{dayLabel(viewDay, today)}</strong>
          <span className="muted small">
            {daysBack === 0 ? shortDate(viewDay, { weekday: 'long' }) : 'Fixing an earlier day'}
            {active.length > 0 && ` · ${doneCount} of ${active.length} done`}
          </span>
        </div>
        <button
          type="button"
          className="quiet round"
          onClick={() => setDaysBack((n) => Math.max(n - 1, 0))}
          disabled={daysBack === 0}
          aria-label="Next day"
        >
          ›
        </button>
      </div>

      <section>
        <div className="section-head">
          <h2>Active habits</h2>
          {!adding && (
            <button type="button" onClick={() => setAdding(true)}>
              + Add habit
            </button>
          )}
        </div>

        {adding && (
          <div className="card">
            <HabitForm saveLabel="Add habit" onSave={addHabit} onCancel={() => setAdding(false)} />
          </div>
        )}

        {active.length > 1 && (
          <div className="toolbar">
            <label>
              Sort by
              <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                {SORTS.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
            {!isCustom && (
              <button
                type="button"
                className="quiet"
                onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
                aria-label={sortDir === 'asc' ? 'Sorted low to high' : 'Sorted high to low'}
              >
                {sortDir === 'asc' ? '↑ Low to high' : '↓ High to low'}
              </button>
            )}
          </div>
        )}

        {isCustom && active.length > 1 && (
          <p className="muted small hint-line">
            Use the ▲ ▼ arrows on each habit to put them in the order you do them.
          </p>
        )}

        {active.length > 0 && (
          <div className="toolbar">
            <label>
              Percent counts
              <select value={windowKey} onChange={(e) => setWindowKey(e.target.value)}>
                {WINDOWS.map((w) => (
                  <option key={w.key} value={w.key}>
                    {w.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}

        {loading ? (
          <p className="empty">Loading…</p>
        ) : active.length === 0 ? (
          <p className="empty">
            No habits yet. Tap <strong>+ Add habit</strong> to start with one small thing.
          </p>
        ) : (
          <ul className="habit-list">
            {active.map(({ habit, stats, count }, index) => (
              <HabitRow
                // Including the day starts the amount box fresh on each day.
                key={checkKey(habit.id, viewDay)}
                habit={habit}
                count={count}
                amount={amounts[checkKey(habit.id, viewDay)] ?? null}
                runs={habit.track_amount ? amountRuns(habit.id, amounts, viewDay) : []}
                viewDay={viewDay}
                stats={stats}
                windowLabel={windowLabel}
                notStarted={viewDay < habit.start_day}
                onSave={(n, amount) => saveCheck(habit, viewDay, n, amount)}
                onEdit={(changes) => updateHabit(habit.id, changes)}
                onRemove={() => stopTracking(habit)}
                onMove={
                  isCustom && active.length > 1
                    ? {
                        // Arrows move within the habit's own group (to do, or finished).
                        up:
                          index > 0 && index !== todoCount ? () => moveHabit(habit, -1) : null,
                        down:
                          index < active.length - 1 && index !== todoCount - 1
                            ? () => moveHabit(habit, 1)
                            : null,
                      }
                    : null
                }
              />
            ))}
          </ul>
        )}
      </section>

      {message && <p className="error">{message}</p>}

      {history.length > 0 && (
        <section>
          <h2>History</h2>
          <p className="muted small">
            Habits you stopped tracking. Their check-offs are kept, and you can start
            tracking them again at any time.
          </p>
          <ul className="habit-list">
            {history.map(({ habit, stats }) => (
              <li key={habit.id} className="card habit past">
                <div className="habit-top">
                  <div>
                    <strong className="habit-name">{habit.name}</strong>
                    <div className="muted small">
                      {habit.times_per_day === 1 ? 'Once a day' : `${habit.times_per_day} times a day`}
                      {' · '}
                      {shortDate(habit.start_day)} to{' '}
                      {shortDate(stoppedDay(habit, today))}
                    </div>
                  </div>
                  <Percent stats={stats} windowLabel="While tracked" />
                </div>
                {habit.track_amount && (
                  <AmountHistory
                    runs={amountRuns(habit.id, amounts, today)}
                    unit={habit.amount_unit}
                  />
                )}
                <div className="row-actions">
                  <button type="button" onClick={() => startTracking(habit)}>
                    Track again
                  </button>
                  <button type="button" className="link danger" onClick={() => deleteForever(habit)}>
                    Delete for good
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ShareApp />
    </main>
  )
}
