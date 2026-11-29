import { createClient } from '@supabase/supabase-js'

// These two values come from your Supabase project (Project Settings -> API Keys)
// and live in the .env.local file, which is never uploaded to GitHub.
// The publishable key is designed to be public; the database rules protect the data.
const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export const isConfigured = Boolean(url && key)

// The one connection the whole app uses to talk to the database.
export const supabase = isConfigured ? createClient(url, key) : null
