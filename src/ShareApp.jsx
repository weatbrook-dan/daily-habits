import { useState } from 'react'
import { supabase } from './supabase'
import { inviteEmailLink, looksLikeEmail, sendInviteEmail } from './invites'

// "Share this app": emails someone an invitation to try Daily Habits.
// They get their own private list of habits; nothing of yours is shared.
export default function ShareApp() {
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [backupLink, setBackupLink] = useState('')

  async function send(event) {
    event.preventDefault()
    const to = email.trim().toLowerCase()
    setBackupLink('')
    if (!looksLikeEmail(to)) return setMessage('Please enter a full email address.')
    setBusy(true)
    setMessage('')

    // Record the invite first; the email function only sends for invites you made.
    const { error } = await supabase.from('invites').insert({ email: to })
    if (error) {
      setBusy(false)
      return setMessage(error.message)
    }

    const problem = await sendInviteEmail(to)
    setBusy(false)
    if (problem) {
      setMessage(`The email couldn't be sent automatically (${problem}). You can send it yourself instead:`)
      setBackupLink(inviteEmailLink(to))
    } else {
      setMessage(`Invitation sent to ${to}.`)
      setEmail('')
    }
  }

  return (
    <section>
      <h2>Share this app</h2>
      <form className="card form" onSubmit={send}>
        <p className="muted small">
          Send someone an invitation by email. They'll get their own private habit
          list. They won't see yours.
        </p>
        <div className="inline">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="friend@example.com"
            autoComplete="off"
            aria-label="Email address to invite"
            required
          />
          <button type="submit" disabled={busy}>
            {busy ? 'Sending…' : 'Send invite'}
          </button>
        </div>
        {message && <p className={backupLink ? 'error' : 'ok'}>{message}</p>}
        {backupLink && (
          <a className="button-link" href={backupLink}>
            Open my email app
          </a>
        )}
      </form>
    </section>
  )
}
