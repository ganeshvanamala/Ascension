function configuration() {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim()
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
  if (typeof url !== 'string' || typeof key !== 'string' || !key.startsWith('sb_publishable_')) return null
  try {
    const parsed = new URL(url)
    if (parsed.protocol === 'https:' || (import.meta.env.DEV && ['localhost', '127.0.0.1'].includes(parsed.hostname))) {
      return { url: parsed.origin, key }
    }
  } catch { /* The public portfolio will use the local content. */ }
  return null
}

export const supabaseConfig = configuration()
