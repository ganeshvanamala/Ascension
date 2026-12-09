import { useRef, useState } from 'react'

export function useTask() {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const running = useRef(false)
  async function run(action: () => Promise<void>, success = '') {
    if (running.current) return
    running.current = true
    setBusy(true)
    setMessage('')
    try { await action(); setMessage(success) }
    catch (error) { setMessage(error instanceof Error ? error.message : 'The request could not be completed.') }
    finally { running.current = false; setBusy(false) }
  }
  return { busy, message, setMessage, run }
}

export function Field({ label, value, change, multiline = false, type = 'text', max = 160, required = false }: {
  label: string; value: string; change: (value: string) => void; multiline?: boolean; type?: string; max?: number; required?: boolean
}) {
  return <label className="realm-field"><span>{label}</span>{multiline
    ? <textarea value={value} maxLength={max} required={required} onChange={event => change(event.target.value)} />
    : <input type={type} value={value} maxLength={max} required={required} onChange={event => change(event.target.value)} />}</label>
}

export const lines = (value: string) => value.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
