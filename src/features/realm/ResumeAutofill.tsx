import { useEffect, useRef, useState } from 'react'
import { requireSupabase } from '../../lib/supabase'
import { supabaseConfig } from '../../lib/supabaseConfig'
import { detailedArchives, parseProfile, profileLabels, profileLists } from './accountData'
import type { SeekerProfile } from './accountData'

const scalarFields = { displayName: 'Display name', headline: 'Headline', bio: 'Biography', aspirations: 'Career vision', github: 'GitHub', linkedin: 'LinkedIn' } as const
const fields = { ...scalarFields, ...profileLabels }
const keys = Object.keys(fields) as (keyof typeof fields)[]

async function extractText(file: File, signal: AbortSignal) {
  if (!file.name.toLowerCase().endsWith('.pdf') || file.size > 10 * 1024 * 1024 || file.size < 5 ||
    await file.slice(0, 5).text() !== '%PDF-') throw new Error('Choose a valid PDF of 10 MB or less.')
  const [pdf, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.mjs?url')])
  signal.throwIfAborted()
  pdf.GlobalWorkerOptions.workerSrc = worker.default
  const task = pdf.getDocument({ data: await file.arrayBuffer(), stopAtErrors: true })
  const abort = () => { void task.destroy().catch(() => {}) }
  signal.addEventListener('abort', abort, { once: true })
  try {
    const document = await task.promise
    let text = ''
    for (let pageNumber = 1; pageNumber <= Math.min(document.numPages, 20) && text.length < 12_000; pageNumber++) {
      signal.throwIfAborted()
      const page = await document.getPage(pageNumber)
      const content = await page.getTextContent()
      text += `${content.items.flatMap(item => 'str' in item ? [item.str + (item.hasEOL ? '\n' : ' ')] : []).join('')}\n`
      page.cleanup()
    }
    if (text.trim().length < 40) throw new Error('This PDF has no readable text. Use a text-based résumé or enter details manually.')
    return text.trim().slice(0, 12_000)
  } finally {
    signal.removeEventListener('abort', abort)
    if (!signal.aborted) await task.destroy()
  }
}

export function ResumeAutofill({ current, accept }: { current: SeekerProfile; accept: (profile: SeekerProfile) => Promise<void> }) {
  const [file, setFile] = useState<File>()
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [review, setReview] = useState<SeekerProfile>()
  const [replace, setReplace] = useState(false)
  const active = useRef<AbortController>(null)
  useEffect(() => () => active.current?.abort(), [])

  function select(next: File | undefined) {
    setFile(next); setReview(undefined); setStatus(''); setConsent(false); setReplace(false)
  }

  async function process() {
    if (!file || !consent || busy || !supabaseConfig) return
    const controller = new AbortController()
    active.current = controller
    setBusy(true); setStatus('Reading résumé…')
    try {
      const text = await extractText(file, controller.signal)
      const { data: { session } } = await requireSupabase().auth.getSession()
      if (!session) throw new Error('Sign in to process a résumé.')
      setStatus('Extracting professional details…')
      const response = await fetch(`${supabaseConfig.url}/functions/v1/resume-autofill`, {
        method: 'POST', headers: { apikey: supabaseConfig.key, Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ consent: true, text }), signal: controller.signal,
      })
      const data = await response.json()
      if (!response.ok) throw new Error(typeof data.error === 'string' ? data.error : 'Résumé processing failed.')
      setReview(parseProfile(data.profile)); setStatus('Review the extracted details before applying them.'); setFile(undefined)
    } catch (error) {
      setStatus(controller.signal.aborted ? 'Processing cancelled.' : error instanceof Error ? error.message : 'Résumé processing failed.')
    } finally { active.current = null; setBusy(false) }
  }

  async function saveReview() {
    if (!review || busy) return
    const edited = parseProfile(review)
    const merged = { ...current }
    for (const field of keys) if (edited[field].length && (replace || !current[field].length)) {
      Object.assign(merged, { [field]: edited[field] })
    }
    merged.entryDetails = { ...current.entryDetails }
    for (const key of detailedArchives) if (merged[key] !== current[key]) delete merged.entryDetails[key]
    setBusy(true)
    try { await accept(merged); setReview(undefined); setStatus('Résumé details saved in your private draft.') }
    catch (error) { setStatus(error instanceof Error ? error.message : 'The draft could not be saved.') }
    finally { setBusy(false) }
  }

  return <section className="realm-form" aria-label="Résumé Autofill">
    <h3>Résumé Autofill</h3>
    <label className="resume-drop" onDragOver={event => event.preventDefault()} onDrop={event => {
      event.preventDefault(); if (!busy) select(event.dataTransfer.files[0])
    }}>Drop a PDF here or choose a file<input type="file" accept="application/pdf,.pdf" disabled={busy}
      onChange={event => { select(event.target.files?.[0]); event.target.value = '' }} /></label>
    {file && <p>{file.name}</p>}
    {file && <label><input type="checkbox" checked={consent} disabled={busy} onChange={event => setConsent(event.target.checked)} />
      Send up to 12,000 characters of extracted résumé text to Gemini. The PDF stays in this browser.</label>}
    {file && <button type="button" className="content-button" disabled={!consent || busy} onClick={() => void process()}>Upload Résumé and Autofill</button>}
    {active.current && busy && <button type="button" className="content-button" onClick={() => active.current?.abort()}>Cancel</button>}
    {review && <div className="realm-form">
      <h4>Review extracted details</h4>
      {keys.map(key => {
        const value = review[key]
        return <label key={key} className="realm-field">{fields[key]}<textarea value={Array.isArray(value) ? value.join('\n') : value} placeholder="Missing from résumé"
          onChange={event => {
            const next = event.target.value
            setReview({ ...review, [key]: profileLists.some(field => field === key) ? next.split('\n') : next })
          }} /></label>
      })}
      <label><input type="checkbox" checked={replace} onChange={event => setReplace(event.target.checked)} /> Replace existing details with the reviewed values</label>
      <div className="realm-actions"><button type="button" className="content-button" disabled={busy} onClick={() => void saveReview()}>Accept &amp; Autofill</button>
        <button type="button" className="content-button" disabled={busy} onClick={() => { setReview(undefined); setStatus('Extracted details discarded.') }}>Discard</button></div>
    </div>}
    {status && <p role="status">{status}</p>}
  </section>
}
