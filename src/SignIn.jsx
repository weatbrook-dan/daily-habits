import { useState } from 'react'
import { supabase } from './supabase'

// Sign-in without passwords: we email you a code (and a link).
// Typing the code works best on phones, especially once the app is
// added to the home screen, because email links open in a different browser.
// Keeps just the numbers from a pasted or typed code (Supabase codes are 6 to 10 digits).
function onlyDigits(text) {
  return String(text ?? '').replace(/\D/g, '').slice(0, 10)
}

export default function SignIn() {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [step, setStep] = useState('email') // 'email' -> 'code'
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function sendCode(event) {
    event.preventDefault()
    setBusy(true)
    setMessage('')
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: window.location.origin },
    })
    setBusy(false)
    if (error) {
      setMessage(error.message)
    } else {
      setStep('code')
    }
  }

  // event: the form submit (if any). typed: a code to use instead of the box (after a paste).
  async function checkCode(event, typed) {
    event?.preventDefault()
    const token = typed ?? code
    if (token.length < 6) return setMessage('Please enter the full code from the email.')
    setBusy(true)
    setMessage('')
    const { error } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token,
      type: 'email',
    })
    setBusy(false)
    // On success, App notices the new sign-in and shows your habits.
    if (error) setMessage(error.message)
  }

  // Whatever gets pasted or typed, keep only the digits (so "Code: 123 456" works).
  function applyCode(text, signInIfComplete) {
    const digits = onlyDigits(text)
    setCode(digits)
    setMessage('')
    if (signInIfComplete && digits.length >= 6) checkCode(null, digits)
  }

  function handlePaste(event) {
    event.preventDefault()
    applyCode(event.clipboardData.getData('text'), true)
  }

  // The "Paste code" button, for phones where long-press paste is awkward.
  async function pasteFromClipboard() {
    try {
      applyCode(await navigator.clipboard.readText(), true)
    } catch {
      setMessage("Couldn't read the clipboard. Press and hold in the box and choose Paste.")
    }
  }

  const canReadClipboard = Boolean(navigator.clipboard?.readText)

  return (
    <main>
      <header>
        <h1>Daily Habits</h1>
        <p className="subtitle">Small steps, every day. Sign in to see your habits.</p>
      </header>

      {step === 'email' ? (
        <form className="card form" onSubmit={sendCode}>
          <label>
            Email
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              required
            />
          </label>
          <button type="submit" disabled={busy}>
            {busy ? 'Sending…' : 'Email me a sign-in code'}
          </button>
        </form>
      ) : (
        <form className="card form" onSubmit={checkCode}>
          <p>
            We sent a code to <strong>{email}</strong>. Enter it below, or tap
            the link in the email.
          </p>
          <label>
            Code
            <div className="inline">
              <input
                type="text"
                value={code}
                onChange={(e) => applyCode(e.target.value, false)}
                onPaste={handlePaste}
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="Type or paste the code"
                required
              />
              {canReadClipboard && (
                <button type="button" className="quiet" onClick={pasteFromClipboard}>
                  Paste code
                </button>
              )}
            </div>
          </label>
          <button type="submit" disabled={busy}>
            {busy ? 'Checking…' : 'Sign in'}
          </button>
          <button type="button" className="quiet" onClick={() => setStep('email')}>
            Use a different email
          </button>
        </form>
      )}

      {message && <p className="error">{message}</p>}
    </main>
  )
}
