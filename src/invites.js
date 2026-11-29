import { supabase } from './supabase'

// Invites always point to the real site, even when testing on your computer
// (a "localhost" link would only work on the computer that sent it).
export const SITE_URL = 'https://habits.weatbrookprayers.com'

// Asks our Supabase "send-invite" function to email the person right away.
// Returns '' on success, or an error message to show.
export async function sendInviteEmail(email) {
  const { data, error } = await supabase.functions.invoke('send-invite', {
    body: { email },
  })
  if (error) {
    // Try to show the function's own explanation, if it gave one.
    try {
      const body = await error.context?.json()
      if (body?.error) return body.error
    } catch {
      // fall through
    }
    return error.message
  }
  return data?.error || ''
}

// Backup when sending fails: a "mailto:" link that opens your own email app
// with the invitation already written. You just press Send.
export function inviteEmailLink(email) {
  const subject = 'Try Daily Habits with me'
  const body =
    "Hi!\n\nI've been using Daily Habits to keep track of my habits, and I thought you might like it too.\n\n" +
    `Go to ${SITE_URL} and sign in with this email address (${email}). ` +
    "You'll get a sign-in code by email; just type it in. Your habits are private to you.\n\n" +
    'On a phone, you can add it to your home screen so it opens like an app.'
  return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

// A simple check that something looks like an email address.
export function looksLikeEmail(text) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)
}
