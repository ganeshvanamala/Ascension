import { useEffect, useRef, useState } from 'react'
import { requireSupabase } from '../../lib/supabase'
import { supabaseConfig } from '../../lib/supabaseConfig'
import { detailedArchives, detailFields, detailGroups, parseProfile, profileLabels } from './accountData'
import type { SeekerProfile } from './accountData'
import { importResume, resumePageText } from './resumeImport'
import type { ResumeField } from './resumeImport'

const fields: Record<ResumeField, string> = { displayName: 'Display name', headline: 'Headline', bio: 'Professional summary', organization: 'Organization',
  currentRole: 'Current role', location: 'City or region', aspirations: 'Career vision', github: 'GitHub', linkedin: 'LinkedIn', ...profileLabels }
const keys = Object.keys(fields) as ResumeField[]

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
      text += `${resumePageText(content.items.filter(item => 'str' in item), page.getViewport({ scale: 1 }).width)}\n\n`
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
  const [dragging, setDragging] = useState(false)
  const [status, setStatus] = useState('')
  const [review, setReview] = useState<SeekerProfile>()
  const [replace, setReplace] = useState(false)
  const [reviewField, setReviewField] = useState<ResumeField>('displayName')
  const [reviewed, setReviewed] = useState<ResumeField[]>([])
  const [extracted, setExtracted] = useState<ResumeField[]>([])
  const reviewDialog = useRef<HTMLDialogElement>(null)
  const hasReview = Boolean(review)
  const active = useRef<AbortController>(null)
  useEffect(() => () => active.current?.abort(), [])
  useEffect(() => {
    const dialog = reviewDialog.current
    if (hasReview && dialog && !dialog.open) dialog.showModal()
    return () => { if (dialog?.open) dialog.close() }
  }, [hasReview])

  function select(next: File | undefined) {
    setFile(next); setReview(undefined); setStatus(''); setConsent(false); setReplace(false); setReviewed([]); setExtracted([])
    if (!next) return
    if (!/\.pdf$/i.test(next.name) || next.size < 5 || next.size > 10 * 1024 * 1024) {
      setFile(undefined)
      setStatus('Choose a PDF of 10 MB or less.')
    }
  }

  async function process() {
    if (!file || !consent || busy || !supabaseConfig) return
    const controller = new AbortController()
    active.current = controller
    setBusy(true); setStatus('Reading résumé…')
    try {
      const text = await extractText(file, controller.signal)
      const { data: { session } } = await requireSupabase().auth.getSession()
      controller.signal.throwIfAborted()
      if (!session) throw new Error('Sign in to process a résumé.')
      setStatus('Extracting professional details…')
      const response = await fetch(`${supabaseConfig.url}/functions/v1/resume-autofill`, {
        method: 'POST', headers: { apikey: supabaseConfig.key, Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ consent: true, text }), signal: controller.signal,
      })
      const data = await response.json()
      if (!response.ok) throw new Error(typeof data.error === 'string' ? data.error : 'Résumé processing failed.')
      const proposed = parseProfile(data.profile)
      const found = keys.filter(key => Boolean(proposed[key]?.length))
      if (!found.length) throw new Error('No supported details were found. Retry with a text résumé or enter your details manually.')
      setReview(proposed); setExtracted(found); setReviewed([]); setReviewField(found[0])
      setStatus('Review the extracted details before applying them.')
    } catch (error) {
      setStatus(controller.signal.aborted ? 'Processing cancelled.' : error instanceof Error ? error.message : 'Résumé processing failed.')
    } finally { active.current = null; setBusy(false) }
  }

  async function saveReview(selected: ResumeField[]) {
    if (!review || busy) return
    const merged = importResume(current, parseProfile(review), selected, replace)
    setBusy(true)
    try {
      await accept(merged)
      const next = [...reviewed, ...selected]
      setReviewed(next)
      const remaining = extracted.find(key => !next.includes(key))
      if (remaining) { setReviewField(remaining); setStatus('Reviewed section saved in your private draft.') }
      else { setReview(undefined); setStatus('Résumé details saved in your private draft.') }
    }
    catch (error) { setStatus(error instanceof Error ? error.message : 'The draft could not be saved.') }
    finally { setBusy(false) }
  }

  const archive = detailedArchives.find(key => key === reviewField)
  const proposal = review?.[reviewField]
  const existing = current[reviewField]
  const pending = extracted.filter(key => !reviewed.includes(key))

  return <section className="realm-form" aria-label="Résumé Autofill">
    <h3>AI Résumé Autofill</h3>
    <label className="resume-drop" data-dragging={dragging || undefined} data-disabled={busy || undefined}
      onDragOver={event => { event.preventDefault(); if (!busy) setDragging(true) }}
      onDragLeave={event => { if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDragging(false) }}
      onDrop={event => { event.preventDefault(); setDragging(false); if (!busy) select(event.dataTransfer.files[0]) }}>
      <span className="resume-file-emblem" aria-hidden="true" />
      <strong>{dragging ? 'Drop your PDF here' : file ? 'Choose a different PDF' : 'Upload Résumé (PDF)'}</strong>
      <small>Click to browse or drop a text-based PDF up to 10 MB.</small><input id="studio-resume-file" type="file" accept="application/pdf,.pdf" disabled={busy}
      onChange={event => { select(event.target.files?.[0]); event.target.value = '' }} /></label>
    {file && <div className="studio-selected-file"><span>{file.name}</span><button type="button" className="quiet-button" disabled={busy} onClick={() => select(undefined)}>Remove file</button></div>}
    {file && <label className="studio-consent"><input type="checkbox" checked={consent} disabled={busy} onChange={event => setConsent(event.target.checked)} />
      Send up to 12,000 characters of extracted résumé text to Gemini. The PDF stays in this browser.</label>}
    {file && <button type="button" className="content-button content-button--primary" disabled={!consent || busy} onClick={() => void process()}>{status && !busy ? 'Retry Extraction' : 'Extract Details'}</button>}
    {active.current && busy && <button type="button" className="content-button" onClick={() => active.current?.abort()}>Cancel</button>}
    {review && <dialog className="realm-dialog realm-dialog--wide studio-import-review" aria-labelledby="studio-import-title" ref={reviewDialog}
      onCancel={event => { event.preventDefault(); if (!busy) setReview(undefined) }}>
      <h3 id="studio-import-title">Review extracted details</h3>
      <p>{pending.length} of {extracted.length} extracted fields ready for review.</p>
      <label className="realm-field">Review section<select value={reviewField} onChange={event => setReviewField(event.target.value as ResumeField)}>
        {keys.map(key => <option key={key} value={key}>{fields[key]} · {reviewed.includes(key) ? 'Saved' : extracted.includes(key) ? Array.isArray(review[key]) ? `${review[key].length} found` : 'Needs review' : 'Missing'}</option>)}
      </select></label>
      <div className="realm-grid studio-review-columns">
        <section><h4>Existing draft</h4>{Array.isArray(existing) ? <ul>{existing.map((item,i) => <li key={i}>{item}
          {archive && Object.entries(current.entryDetails?.[archive]?.[i] ?? {}).map(([key,value]) => <div key={key}>{value}</div>)}</li>)}</ul> : <p>{existing || 'Empty'}</p>}</section>
        <section><h4>Proposed</h4>{Array.isArray(proposal) ? proposal.map((value, index) => <div key={index} className="studio-review-entry">
          <label className="realm-field">Entry {index + 1}<input value={value} onChange={e => setReview({ ...review, [reviewField]: proposal.map((item,row) => row === index ? e.target.value : item) })} /></label>
          {archive && detailGroups[archive].map(field => {
            const old = review.entryDetails?.[archive]?.[index]?.[field]
            if (!old) return null
            return <label key={field} className="realm-field">{detailFields[field][0]}<textarea value={old} onChange={e => {
              const details = proposal.map((_, i) => i === index ? { ...review.entryDetails?.[archive]?.[i], [field]: e.target.value } : review.entryDetails?.[archive]?.[i] ?? {})
              setReview({ ...review, entryDetails: { ...review.entryDetails, [archive]: details } })
            }} /></label>
          })}
          <button type="button" className="quiet-button" onClick={() => setReview({ ...review, [reviewField]: proposal.map((item,row) => row === index ? '' : item) })}>Discard entry {index + 1}</button>
        </div>) : <label className="realm-field">{fields[reviewField]}<textarea value={proposal ?? ''} placeholder="Missing from résumé"
          onChange={e => setReview({ ...review, [reviewField]: e.target.value })} /></label>}
        </section>
      </div>
      <label className="studio-consent"><input type="checkbox" checked={replace} disabled={busy} onChange={event => setReplace(event.target.checked)} /> Replace existing details with the reviewed values</label>
      <div className="realm-actions"><button type="button" className="content-button" disabled={busy || !pending.includes(reviewField)} onClick={() => void saveReview([reviewField])}>Accept Section</button>
        <button type="button" className="content-button content-button--primary" disabled={busy || !pending.length} onClick={() => void saveReview(pending)}>Accept All Reviewed Details</button>
        <button type="button" className="content-button" disabled={busy} onClick={() => { setReview(undefined); setStatus('Extracted details discarded.') }}>Discard</button></div>
      {status && <p role="status">{status}</p>}
    </dialog>}
    {status && !review && <p role="status">{status}</p>}
  </section>
}
