import { useEffect, useState } from 'react'
import { essences } from '../../content/essences'
import type { EssenceId } from '../../content/essences'
import { draftPublication, makeDraft } from '../../content/creatorDraft'
import type { CreatorDraft, DraftArchive, DraftItem } from '../../content/creatorDraft'
import { normalizePortfolio, refreshPublishedPortfolio } from '../../content/publishedPortfolio'
import { portfolioProvider } from '../../content/portfolio'
import type { Media, PortfolioContent } from '../../content/portfolio'
import { dataFrom, requireSupabase } from '../../lib/supabase'
import { json, record, stringList, text } from '../../services/documents'
import { deleteMedia, listMedia, previewMedia, uploadMedia, withSignedMedia } from '../../services/media'
import type { Asset } from '../../services/media'
import { Field, lines, useTask } from '../../ui/realmControls'
import { PortfolioSection } from '../../ui/PortfolioSection'
import { defaultSettings, getSettings } from '../realm/accountData'
import type { Settings } from '../realm/accountData'
import { SeekerCard } from '../realm/SeekerProfile'
import { parseProfile } from '../realm/accountData'

type Panel = 'Overview' | 'My Portfolio' | 'Sacred Archives' | 'Media Library' | 'Seekers' | 'Settings'
const panels: Panel[] = ['Overview','My Portfolio','Sacred Archives','Media Library','Seekers','Settings']
const profileFields = [
  ['displayName','Name'], ['title','Professional headline'], ['tagline','Tagline'], ['biography','Biography'],
  ['availability','Availability'], ['email','Contact email'], ['github','GitHub URL'], ['linkedin','LinkedIn URL'],
] as const
const projectFields = [
  ['id','Project identifier'], ['name','Project name'], ['role','Role'], ['category','Category'], ['status','Status'],
  ['overview','Short description'], ['description','Detailed description'], ['problem','Problem statement'], ['solution','Solution'],
  ['features','Features'], ['technology','Technology stack'], ['architecture','Architecture'], ['contributions','Individual contributions'],
  ['challenges','Challenges'], ['impact','Outcomes'], ['demo','Website URL'], ['source','GitHub URL'],
] as const
const entryFields = [['title','Title'],['context','Context'],['dates','Dates'],['description','Description'],['items','Details']] as const
const listFields = new Set(['features','technology','contributions','impact','items'])

function parseDraft(value: unknown) {
  const draft = record(value)
  return typeof draft.revision === 'number' && draft.revision > 0 ? draft as unknown as CreatorDraft : makeDraft(portfolioProvider.getPortfolio())
}

function AssetSelect({ assets, label, value, change }: { assets: Asset[]; label: string; value: string; change: (value: string) => void }) {
  return <label className="realm-field">{label}<select value={value} onChange={event => change(event.target.value)}>
    <option value="">Choose media</option>
    {assets.map(item => <option value={`storage:${item.path}`} key={item.id}>{item.label}</option>)}
  </select></label>
}

function PortfolioFields({ draft, change, assets }: { draft: CreatorDraft; change: (draft: CreatorDraft) => void; assets: Asset[] }) {
  const profile = draft.profile
  const update = (patch: Partial<CreatorDraft['profile']>) => change({ ...draft, profile: { ...profile, ...patch } })
  return <div className="realm-grid">
    {profileFields.map(([key, label]) => <Field key={key} label={label} value={profile[key] ?? ''}
      change={value => update({ [key]: value })} multiline={key === 'biography'} max={key === 'biography' ? 2400 : 250} />)}
    <AssetSelect assets={assets.filter(item => item.mime === 'application/pdf')} label="Résumé PDF" value={profile.resume?.href ?? ''}
      change={href => update({ resume: href ? { href, fileName: profile.resume?.fileName ?? 'Resume.pdf' } : undefined })} />
    {profile.resume && <Field label="Résumé filename" value={profile.resume.fileName}
      change={fileName => update({ resume: { href: profile.resume!.href, fileName } })} />}
    <Field label="Academic statistic" value={draft.academicHighlight?.value ?? ''} change={value => change({
      ...draft, academicHighlight: value ? { value, verification: draft.academicHighlight?.verification ?? 'reported' } : undefined,
    })} />
    {draft.academicHighlight && <label className="realm-field">Verification<select value={draft.academicHighlight.verification}
      onChange={event => change({ ...draft, academicHighlight: { value: draft.academicHighlight!.value,
        verification: event.target.value === 'verified' ? 'verified' : 'reported' } })}>
      <option value="reported">Reported</option><option value="verified">Verified</option>
    </select></label>}
  </div>
}

function EditableArchive({ archive, id, update, assets }: {
  archive: DraftArchive; id: EssenceId; update: (next: DraftArchive) => void; assets: Asset[]
}) {
  function updateItem(key: string, change: (item: DraftItem) => DraftItem) {
    update({ ...archive, items: archive.items.map(item => item.key === key ? change(item) : item) })
  }
  function move(index: number, delta: number) {
    const items = [...archive.items], other = index + delta
    if (!items[other]) return
    ;[items[index], items[other]] = [items[other], items[index]]
    update({ ...archive, items })
  }
  function add(kind: DraftItem['kind']) {
    const key = crypto.randomUUID()
    const content = kind === 'project' ? { id: `project-${key.slice(0, 8)}`, name: 'New project', category: '', overview: 'Project summary',
      features: [], technology: [], featured: true } : kind === 'group' ? { title: 'New group', items: [] } : { title: 'New entry' }
    update({ ...archive, items: [...archive.items, { key, kind, visible: true, content }] })
  }
  return <div className="realm-form">
    <div className="realm-grid">
      <Field label="Archive title" value={archive.archiveTitle} change={archiveTitle => update({ ...archive, archiveTitle })} />
      <Field label="Introduction" value={archive.intro ?? ''} change={intro => update({ ...archive, intro })} multiline max={1600} />
      <Field label="Closing statement" value={archive.closing ?? ''} change={closing => update({ ...archive, closing })} multiline max={1600} />
      <label><input type="checkbox" checked={archive.timeline === true} onChange={event => update({ ...archive, timeline: event.target.checked })} /> Timeline layout</label>
    </div>
    <div className="realm-actions">
      <button type="button" className="content-button" onClick={() => add('entry')}>Add Entry</button>
      <button type="button" className="content-button" onClick={() => add('group')}>Add List</button>
      {id === 'projects' && <button type="button" className="content-button" onClick={() => add('project')}>Add Project</button>}
    </div>
    {archive.items.map((item, index) => {
      const project = item.kind === 'project'
      const fields = project ? projectFields : item.kind === 'group' ? [['title','Title'],['items','Items']] as const : entryFields
      const refKey = project ? 'gallery' : 'media'
      const linked = Array.isArray(item.content[refKey]) ? item.content[refKey].map(record) : []
      const updateField = (key: string, value: unknown) => updateItem(item.key, old => ({ ...old, content: { ...old.content, [key]: value } }))
      const founder = ['codefora','kampuskart'].includes(text(item.content.id))
      const privateSource = ['su-ai','suai'].includes(text(item.content.id))
      return <details className="realm-panel" key={item.key}>
        <summary>{text(item.content.name ?? item.content.title) || 'Untitled'} <small>{item.visible ? 'Visible when published' : 'Hidden'}</small></summary>
        <div className="realm-grid">
          {fields.map(([key, label]) => {
            if ((key === 'role' || key === 'id') && founder) return <p key={key}>{label} · {text(item.content[key])}</p>
            if (key === 'source' && privateSource) return null
            const list = listFields.has(key)
            const multiline = list || ['overview','description','problem','solution','architecture','challenges'].includes(key)
            return list
              ? <label key={key} className="realm-field">{label}<small>One per line</small><textarea defaultValue={stringList(item.content[key]).join('\n')}
                  onChange={event => updateField(key, lines(event.target.value))} maxLength={5000} /></label>
              : <Field key={key} label={label} value={text(item.content[key])} change={value => updateField(key, value)}
                  multiline={multiline} max={multiline ? 5000 : 2048} />
          })}
          {item.kind === 'entry' && <>
            <Field label="Verification label" value={text(record(item.content.verification).label)} change={label =>
              updateField('verification', { ...record(item.content.verification), label })} />
            <Field label="Verification URL" value={text(record(item.content.verification).href)} change={href =>
              updateField('verification', { ...record(item.content.verification), href })} max={2048} />
          </>}
        </div>
        {item.kind !== 'group' && <>
          <AssetSelect assets={project ? assets.filter(asset => asset.mime !== 'application/pdf') : assets} value=""
            label={project ? 'Attach screenshot' : 'Attach image or PDF'} change={src => {
              const media = assets.find(asset => `storage:${asset.path}` === src)
              if (!media || linked.some(item => item.src === src)) return
              const attachment: Media = { kind: media.mime === 'application/pdf' ? 'pdf' : 'image', src, label: media.label }
              updateField(refKey, [...linked, attachment])
            }} />
          {linked.map((media, i) => <p key={i}>{text(media.label)} <button className="quiet-button" type="button"
            onClick={() => updateField(refKey, linked.filter((_, at) => at !== i))}>Detach</button></p>)}
        </>}
        <div className="realm-actions">
          <label><input type="checkbox" checked={item.visible} onChange={event => {
            const visible = event.target.checked
            updateItem(item.key, old => ({ ...old, visible }))
          }} /> Visible</label>
          {project && <label><input type="checkbox" checked={item.content.featured !== false}
            onChange={event => updateField('featured', event.target.checked)} /> Featured</label>}
          <button type="button" className="content-button" disabled={index === 0} onClick={() => move(index,-1)}>Move Up</button>
          <button type="button" className="content-button" disabled={index === archive.items.length - 1} onClick={() => move(index,1)}>Move Down</button>
          <button type="button" className="content-button" onClick={() => {
            if (window.confirm('Remove this item from the draft?')) update({ ...archive, items: archive.items.filter(existing => existing.key !== item.key) })
          }}>Remove</button>
        </div>
      </details>
    })}
  </div>
}

function Overview() {
  const [overview, setOverview] = useState<Record<string, unknown>>()
  const task = useTask()
  const load = () => task.run(async () => setOverview(record(await dataFrom(requireSupabase().rpc('creator_overview')))))
  useEffect(() => {
    let current = true
    void dataFrom(requireSupabase().rpc('creator_overview')).then(data => { if (current) setOverview(record(data)) })
      .catch(error => { if (current) setOverview({ error: error instanceof Error ? error.message : 'Overview unavailable' }) })
    return () => { current = false }
  }, [])
  const publication = record(overview?.publication)
  const audit = Array.isArray(overview?.audit) ? overview.audit.map(record) : []
  return <div className="realm-form">
    <div className="realm-stats">{([['seekers','Registered Seekers'],['published_seekers','Published profiles'],['online','Online now']] as const)
      .map(([key, label]) => <div key={key} className="realm-panel"><strong>{typeof overview?.[key] === 'number' ? String(overview[key]) : '—'}</strong><span>{label}</span></div>)}</div>
    <p>{publication.date ? `Portfolio published ${new Date(text(publication.date)).toLocaleString()}` : overview ? 'No Supabase publication yet.' : 'Loading status…'}</p>
    <button className="content-button" type="button" disabled={task.busy} onClick={() => void load()}>Refresh</button>
    <h3>Recent administrative activity</h3>
    {audit.length ? <ul className="realm-list">{audit.map((row, index) => <li key={index}><strong>{text(row.action)}</strong>
      <span>{new Date(text(row.created_at)).toLocaleString()} · Actor {text(row.actor_id) || 'system'}{row.target_id ? ` · Target ${text(row.target_id)}` : ''}</span></li>)}</ul>
      : <p>No recorded activity.</p>}
    {(overview?.error || task.message) && <p role="status">{text(overview?.error) || task.message}</p>}
  </div>
}

function MediaLibrary({ owner, assets, refresh, replace }: {
  owner: string; assets: Asset[]; refresh: () => Promise<void>; replace: (before: string, after: string) => void
}) {
  const [file, setFile] = useState<File>()
  const [label, setLabel] = useState('')
  const [replacement, setReplacement] = useState('')
  const [preview, setPreview] = useState<{ url: string; asset: Asset }>()
  const task = useTask()
  return <div className="realm-form">
    <form className="realm-panel" onSubmit={event => {
      event.preventDefault()
      if (!file) return
      void task.run(async () => {
        const asset = await uploadMedia('ascension-media', owner, file, label)
        if (replacement) replace(`storage:${replacement}`, `storage:${asset.path}`)
        await refresh()
        setFile(undefined); setLabel(''); setReplacement('')
      }, replacement ? 'Uploaded and replaced in the working draft. Save and publish to replace the live file.' : 'Media uploaded.')
    }}>
      <Field label="File label" value={label} change={setLabel} max={120} />
      <label className="realm-field">Image or PDF<input type="file" accept="image/jpeg,image/png,image/webp,application/pdf"
        onChange={event => setFile(event.currentTarget.files?.[0])} /></label>
      <label className="realm-field">Replace references in the draft<select value={replacement} onChange={event => setReplacement(event.target.value)}>
        <option value="">Keep as a new file</option>{assets.map(item => <option key={item.id} value={item.path}>{item.label}</option>)}
      </select></label>
      <button className="content-button content-button--primary" disabled={!file || task.busy}>Upload</button>
    </form>
    {preview && <div className="realm-panel">{preview.asset.mime.startsWith('image/') && <img className="realm-media-preview" src={preview.url} alt={preview.asset.label} />}
      <a className="content-button" href={preview.url} target="_blank" rel="noreferrer">Open {preview.asset.label}</a></div>}
    <ul className="realm-list">{assets.map(item => <li key={item.id}>
      <span><strong>{item.label}</strong> · {item.published ? 'Published' : 'Private'}</span>
      <div className="realm-actions"><button type="button" className="content-button" onClick={() =>
        void task.run(async () => setPreview({ url: await previewMedia('ascension-media', item.path), asset: item }))}>Preview</button>
        <button type="button" className="content-button" disabled={item.published || task.busy} onClick={() => {
          if (!window.confirm(`Delete ${item.label} from the media library?`)) return
          void task.run(async () => { await deleteMedia('ascension-media', item.path); await refresh() }, 'Media deleted.')
        }}>Delete</button></div>
    </li>)}</ul>
    {task.message && <p role="status">{task.message}</p>}
  </div>
}

function Moderation() {
  const [query, setQuery] = useState('')
  const [seekers, setSeekers] = useState<Record<string, unknown>[]>([])
  const [reports, setReports] = useState<Record<string, unknown>[]>([])
  const [published, setPublished] = useState<unknown>()
  const task = useTask()
  async function load(search: string) {
    const client = requireSupabase()
    const [people, queue] = await Promise.all([dataFrom(client.rpc('creator_seekers', { p_query: search })), dataFrom(client.rpc('creator_reports'))])
    setSeekers(Array.isArray(people) ? people.map(record) : [])
    setReports(Array.isArray(queue) ? queue.map(record) : [])
  }
  useEffect(() => {
    const client = requireSupabase()
    let live = true
    void Promise.all([dataFrom(client.rpc('creator_seekers', {})), dataFrom(client.rpc('creator_reports'))]).then(([people, queue]) => {
      if (!live) return
      setSeekers(Array.isArray(people) ? people.map(record) : [])
      setReports(Array.isArray(queue) ? queue.map(record) : [])
    }).catch(() => {})
    return () => { live = false }
  }, [])
  return <div className="realm-form">
    <form className="realm-actions" onSubmit={event => { event.preventDefault(); void task.run(() => load(query)) }}>
      <Field label="Search Seekers by username, published name or account ID" value={query} change={setQuery} max={100} />
      <button className="content-button" disabled={task.busy}>Search</button>
    </form>
    {published ? <SeekerCard profile={parseProfile(published)} /> : null}
    <ul className="realm-list">{seekers.map(row => <li key={text(row.id)}><div>
      <strong>{text(row.username) || 'Unnamed Seeker'}</strong><span> · {text(row.status)} · {text(row.visibility)}</span>
      {row.deletion_requested_at ? <p>Account deletion requested · {text(row.id)}</p> : null}
    </div><div className="realm-actions">
      {row.published ? <button type="button" className="content-button" onClick={() => setPublished(row.published)}>View Profile</button> : null}
      {([['hide','Hide'],['suspend','Suspend'],['restore','Restore'],['remove_public','Remove Content']] as const).map(([action, label]) =>
        <button type="button" className="content-button" key={action} disabled={task.busy} onClick={() => {
          if (!window.confirm(`${label} this Seeker?`)) return
          void task.run(async () => {
            await dataFrom(requireSupabase().rpc('moderate_seeker', { p_id: text(row.id), p_action: action }))
            setPublished(undefined)
            await load(query)
          }, 'Moderation updated.')
        }}>{label}</button>)}
    </div></li>)}</ul>
    <h3>Profile reports</h3>
    {reports.length === 0 && <p>No reports.</p>}
    <ul className="realm-list">{reports.map(row => <li key={text(row.id)}>
      <p>{text(row.reason)} · {text(row.status)}</p>
      <small>Profile {text(row.subject_id) || 'removed'}</small>
      {row.status === 'open' && <div className="realm-actions">{(['resolved','dismissed'] as const).map(status =>
        <button type="button" className="content-button" disabled={task.busy} key={status} onClick={() => void task.run(async () => {
          await dataFrom(requireSupabase().rpc('review_report', { p_id: text(row.id), p_status: status }))
          await load(query)
        }, 'Report reviewed.')}>{status === 'resolved' ? 'Resolve' : 'Dismiss'}</button>)}</div>}
    </li>)}</ul>
    {task.message && <p role="status">{task.message}</p>}
  </div>
}

function PlatformSettings() {
  const [settings, setSettings] = useState<Settings>(defaultSettings)
  const [ready, setReady] = useState(false)
  const task = useTask()
  useEffect(() => {
    let live = true
    void getSettings().then(value => { if (live) { setSettings(value); setReady(true) } }).catch(() => {})
    return () => { live = false }
  }, [])
  return <form className="realm-form" onSubmit={event => {
    event.preventDefault()
    void task.run(async () => { await dataFrom(requireSupabase().rpc('save_platform_settings', { p_settings: json(settings) })) }, 'Platform settings saved.')
  }}>
    <fieldset disabled={!ready || task.busy} className="realm-grid">
      {([['online_enabled','Enable online mode'],['maintenance','Online maintenance mode'],['registration_enabled','Enable registration']] as const)
        .map(([key,label]) => <label key={key}><input type="checkbox" checked={settings[key]}
          onChange={event => setSettings(previous => ({ ...previous, [key]: event.target.checked }))} /> {label}</label>)}
      {([['max_seekers','Maximum live Seekers',2,16],['max_npcs','Maximum offline Seekers',0,8],['lease_seconds','Session timeout in seconds',30,90]] as const)
        .map(([key,label,min,max]) => <label className="realm-field" key={key}>{label}<input type="number" min={min} max={max}
          required value={settings[key]} onChange={event => setSettings(previous => ({ ...previous, [key]: Number(event.target.value) }))} /></label>)}
      <Field label="Realm announcement" value={settings.announcement} change={value => setSettings(previous => ({ ...previous, announcement: value }))} multiline max={350} />
    </fieldset>
    <button className="content-button content-button--primary" disabled={!ready || task.busy}>Save Settings</button>
    {!ready && <p role="status">Settings are unavailable until the server responds.</p>}
    {task.message && <p role="status">{task.message}</p>}
  </form>
}

export function CreatorSanctum({ owner }: { owner: string }) {
  const [panel, setPanel] = useState<Panel>('Overview')
  const [id, setId] = useState<EssenceId>('education')
  const [draft, setDraft] = useState<CreatorDraft>()
  const [dirty, setDirty] = useState(false)
  const [assets, setAssets] = useState<Asset[]>([])
  const [preview, setPreview] = useState<PortfolioContent>()
  const task = useTask()
  async function refreshMedia() { setAssets(await listMedia('ascension-media')) }
  function edit(next: CreatorDraft) { setDraft(next); setDirty(true); setPreview(undefined) }
  async function save() {
    if (!draft) return
    const next = parseDraft(await dataFrom(requireSupabase().rpc('save_creator_draft', { p_document: json(draft), p_expected: draft.revision })))
    setDraft(next); setDirty(false)
  }
  useEffect(() => {
    let live = true
    void Promise.all([dataFrom(requireSupabase().rpc('creator_draft')), listMedia('ascension-media')]).then(([row, media]) => {
      if (live) { setDraft(parseDraft(row)); setAssets(media) }
    }).catch(() => {})
    return () => { live = false }
  }, [])
  return <div className="sanctum">
    <nav className="realm-tabs" aria-label="Creator modules">{panels.map(item => <button type="button" key={item}
      aria-pressed={panel === item} onClick={() => { setPanel(item); setPreview(undefined) }}>{item}</button>)}</nav>
    {panel === 'Overview' && <Overview />}
    {panel === 'My Portfolio' && draft && <PortfolioFields draft={draft} change={edit} assets={assets} />}
    {panel === 'Sacred Archives' && draft && <>
      <label className="realm-field archive-select">Sacred archive<select value={id} onChange={event => setId(event.target.value as EssenceId)}>
        {essences.map(item => <option key={item.id} value={item.id}>{item.section}</option>)}
      </select></label>
      <EditableArchive key={id} archive={draft.archives[id]} id={id} assets={assets}
        update={next => edit({ ...draft, archives: { ...draft.archives, [id]: next } })} />
    </>}
    {panel === 'Media Library' && <MediaLibrary owner={owner} assets={assets} refresh={refreshMedia} replace={(before, after) => {
      if (!draft) return
      edit(JSON.parse(JSON.stringify(draft, (_, value: unknown) => value === before ? after : value)) as CreatorDraft)
    }} />}
    {panel === 'Seekers' && <Moderation />}
    {panel === 'Settings' && <PlatformSettings />}
    {['My Portfolio','Sacred Archives','Media Library'].includes(panel) && (draft ? <div className="realm-actions">
      <button type="button" className="content-button content-button--primary" disabled={!dirty || task.busy}
        onClick={() => void task.run(save, 'Draft saved.')}>Save Draft</button>
      <button type="button" className="content-button" disabled={task.busy} onClick={() => void task.run(async () => {
        const content = normalizePortfolio(await withSignedMedia(draftPublication(draft), 'ascension-media'))
        if (!content) throw new Error('Fill in the required profile and archive fields to preview the draft.')
        setPreview(content)
      })}>Preview</button>
      <button type="button" className="content-button" disabled={dirty || task.busy || !draft.revision} onClick={() => {
        if (!window.confirm('Publish the saved draft to the portfolio and seven archives?')) return
        void task.run(async () => {
          await dataFrom(requireSupabase().rpc('publish_portfolio', { p_expected: draft.revision }))
          await refreshPublishedPortfolio(true)
        }, 'Published to the portfolio and Sacred Archives.')
      }}>Publish</button>
    </div> : <p role="status">The draft is unavailable.</p>)}
    {preview && <section className="realm-panel sanctum-preview">
      <div className="realm-actions"><h3>Draft Preview</h3><button type="button" className="content-button" onClick={() => setPreview(undefined)}>Close Preview</button></div>
      <h4>{preview.profile.displayName} · {preview.profile.title}</h4><p>{preview.profile.biography || preview.profile.tagline}</p>
      <PortfolioSection section={preview.sections[id]} illustrated />
    </section>}
    {task.message && <p role="status">{task.message}</p>}
  </div>
}
