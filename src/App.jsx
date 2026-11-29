import { useEffect, useState } from 'react'
import { isConfigured, supabase } from './supabase'
import SignIn from './SignIn'
import Habits from './Habits'
import './App.css'

// The top of the app: decides whether to show the sign-in screen or your habits.
function App() {
  const [session, setSession] = useState(null)
  const [checking, setChecking] = useState(isConfigured)

  useEffect(() => {
    if (!isConfigured) return

    // Are we already signed in from an earlier visit?
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setChecking(false)
    })

    // Notice when someone signs in or out.
    const { data } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  if (!isConfigured) {
    return (
      <main>
        <h1>Daily Habits</h1>
        <p className="error">
          The app isn't connected to Supabase yet. Copy <code>.env.example</code> to{' '}
          <code>.env.local</code>, fill in your project's values, and restart the app.
        </p>
      </main>
    )
  }

  if (checking) return <main><p className="empty">Loading…</p></main>

  // "key" makes React start fresh if a different person signs in.
  return session ? <Habits key={session.user.id} session={session} /> : <SignIn />
}

export default App
