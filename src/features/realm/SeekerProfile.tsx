import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { dataFrom, requireSupabase } from '../../lib/supabase'
import { httpsUrl, json } from '../../services/documents'
import { deleteMedia, listMedia, previewMedia, uploadMedia } from '../../services/media'
import type { Asset } from '../../services/media'
import { Field, useTask } from '../../ui/realmControls'
import { accentColors, avatarAccents, avatarPresets, defaultAvatar, detailedArchives, detailFields, detailGroups, parseAccount, parseProfile, profileLabels, profileLists } from './accountData'
import type { Account, ArchiveDetail, AvatarAppearance, DetailedArchive, SeekerProfile as Profile } from './accountData'
import { ResumeAutofill } from './ResumeAutofill'
import { realmWorld } from '../multiplayer/realmWorld'
import { friendStatus } from './friends'

const StudioAvatar = lazy(() => import('./StudioAvatar'))

function AvatarSwatch({ avatar }: { avatar: AvatarAppearance }) {
  return <div className="realm-avatar-swatch" aria-label="Avatar colors" role="img"
    style={{ background: `radial-gradient(ellipse at 50% 21%, ${avatar.cloak} 0 15%, transparent 16%), conic-gradient(from 115deg at 50% 30%, transparent 0deg, ${avatar.robe} 10deg 121deg, transparent 131deg), #18131f`,
      borderColor: accentColors[avatar.accent] }} />
}

function SeekerPhoto({ path }: { path: string }) {
  const [picture, setPicture] = useState('')
  useEffect(() => {
    if (!path.startsWith('storage:')) return
    let valid = true
    void previewMedia('ascension-photos', path.slice(8)).then(url => { if (valid) setPicture(url) }).catch(() => {})
    return () => { valid = false }
  }, [path])
  return picture ? <img className="seeker-photo" src={picture} alt="" /> : null
}

export function SeekerCard({ profile }: { profile: Profile }) {
  const socials = [{ href: httpsUrl(profile.github), label: 'GitHub' }, { href: httpsUrl(profile.linkedin), label: 'LinkedIn' },
    ...profile.links.map(link => ({ href: httpsUrl(link), label: 'Portfolio link' }))]
  return <article className="seeker-card">
    {profile.photo && <SeekerPhoto key={profile.photo} path={profile.photo} />}
    <h3>{profile.displayName}</h3>
    {profile.headline && <p className="realm-lead">{profile.headline}</p>}
    {profile.organization && <p>{profile.organization}</p>}
    {profile.bio && <p>{profile.bio}</p>}
    <div className="realm-grid">{profileLists.filter(key => key !== 'links').map(key => profile[key].length > 0 &&
      <section key={key}><h4>{profileLabels[key]}</h4><ul>{profile[key].map((line, index) => <li key={index}>{line}</li>)}</ul></section>)}</div>
    {profile.aspirations && <section><h4>Career aspirations</h4><p>{profile.aspirations}</p></section>}
    <div className="realm-actions">{socials.map(({ href, label }, index) => href &&
      <a className="content-button" key={index} href={href} target="_blank" rel="noreferrer">{label}</a>)}</div>
  </article>
}

const profileFields = [
  ['displayName', 'Display name'], ['headline', 'Professional headline'], ['organization', 'College or organization'],
  ['currentRole', 'Current role'], ['location', 'City or region (optional)'],
  ['bio', 'Biography'], ['aspirations', 'Career aspirations'], ['github', 'GitHub URL'], ['linkedin', 'LinkedIn URL'],
] as const

const studioSections = [
  ['personal', 'Personal Information'], ['summary', 'Professional Summary'], ['education', 'Education'],
  ['experience', 'Work Experience'], ['projects', 'Projects'], ['skills', 'Skills'],
  ['achievements', 'Achievements and Certifications'], ['leadership', 'Leadership'], ['vision', 'Career Vision'],
  ['links', 'Links and Profiles'], ['avatar', 'Avatar Customization'], ['review', 'Review and Publish'],
] as const
type StudioSection = typeof studioSections[number][0]
type StudioStatus = 'Not started' | 'In progress' | 'Complete' | 'Needs review'
const studioTips: Record<StudioSection, string> = {
  personal: 'Use the name you want visitors to see and a headline that describes what you do.',
  summary: 'Describe the work you enjoy and what you bring to a team in a few sentences.',
  education: 'List your institution, qualification, and dates. Add a grade only if you want it public.',
  experience: 'Use separate entries for each role. Give an example of your work or its impact.',
  projects: 'Describe what you built, what you contributed, and how someone can see it.',
  skills: 'Add one skill per tag so visitors can scan the tools you use.',
  achievements: 'Include the issuer, date, and a public credential link where available.',
  leadership: 'Explain what you were responsible for and who benefited.',
  vision: 'Describe the kind of work or impact you want to pursue next.',
  links: 'Use public HTTPS links that recruiters can open without signing in.',
  avatar: 'Drag the preview or use the rotation controls to inspect your avatar.',
  review: 'Preview the saved journey and check your attached PDF for private details before publishing.',
}

function profileProgress(profile: Profile, avatar: AvatarAppearance, visibility: Account['visibility']): Record<StudioSection, StudioStatus> {
  const has = (value: string) => Boolean(value.trim())
  const list = (values: string[]): StudioStatus => values.some(has) ? values.every(has) ? 'Complete' : 'Needs review' : 'Not started'
  const field = (value: string): StudioStatus => has(value) ? 'Complete' : 'Not started'
  return {
    personal: has(profile.displayName) && has(profile.headline) ? 'Complete' : has(profile.displayName) || has(profile.headline) || has(profile.organization) ? 'In progress' : 'Not started',
    summary: field(profile.bio), education: list(profile.education), experience: list(profile.experience), projects: list(profile.projects),
    skills: list(profile.skills), achievements: list(profile.achievements), leadership: list(profile.leadership), vision: field(profile.aspirations),
    links: list([...profile.links, ...[profile.github, profile.linkedin].filter(has)]),
    avatar: Object.entries(avatar).some(([key, value]) => value !== defaultAvatar[key as keyof AvatarAppearance]) ? 'Complete' : 'Not started',
    review: visibility === 'public' || visibility === 'friends' ? 'Complete' : has(profile.displayName) ? 'Needs review' : 'Not started',
  }
}

export function SeekerProfile({ account, update, onDirtyChange }: {
  account: Account; update: (next: Account) => void; onDirtyChange: (dirty: boolean) => void
}) {
  const [profile, setProfile] = useState(account.profile)
  const [avatar, setAvatar] = useState(account.avatar)
  const [preview, setPreview] = useState(false)
  const [sectionIndex, setSectionIndex] = useState(0)
  const [file, setFile] = useState<File>()
  const [resumeFile, setResumeFile] = useState<File>()
  const [photos, setPhotos] = useState<Asset[]>([])
  const sectionHeading = useRef<HTMLHeadingElement>(null)
  const focusEntry = useRef(false)
  const entryList = useRef<HTMLFieldSetElement>(null)
  const task = useTask()
  const [section, sectionTitle] = studioSections[sectionIndex]
  const savedProgress = profileProgress(account.profile, account.avatar, account.visibility)
  const draftProgress = profileProgress(profile, avatar, account.visibility)
  const completed = Object.values(savedProgress).filter(value => value === 'Complete').length
  const draftCompleted = Object.values(draftProgress).filter(value => value === 'Complete').length
  const percent = Math.round(draftCompleted / studioSections.length * 100)
  const avatarChanged = JSON.stringify(avatar) !== JSON.stringify(account.avatar)
  const dirty = avatarChanged || JSON.stringify(profile) !== JSON.stringify(account.profile)
  if (dirty && draftProgress.review === 'Complete') draftProgress.review = 'Needs review'
  function openSection(index: number) {
    setSectionIndex(index)
    requestAnimationFrame(() => sectionHeading.current?.focus())
  }
  useEffect(() => {
    onDirtyChange(dirty)
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => { onDirtyChange(false); window.removeEventListener('beforeunload', warn) }
  }, [dirty, onDirtyChange])
  const activeList = profileLists.find(key => key === section)
  const visibleEntries = activeList ? profile[activeList].length : 0
  const suggestions = studioSections.map(([key, label], index) => ({ key, label, index }))
    .filter(({ key }) => key !== section && draftProgress[key] !== 'Complete').slice(0, 4)
  useEffect(() => {
    if (!focusEntry.current) return
    focusEntry.current = false
    Array.from(entryList.current?.querySelectorAll<HTMLInputElement>('[data-entry-title] input') ?? []).at(-1)?.focus()
  }, [visibleEntries])
  useEffect(() => {
    let live = true
    void listMedia('ascension-photos').then(items => { if (live) setPhotos(items) }).catch(() => {})
    return () => { live = false }
  }, [])
  function useAccount(value: unknown) {
    const next = parseAccount(value)
    if (!next) throw new Error('The account could not be loaded.')
    update(next)
    return next
  }
  async function save(next = profile) {
    if (profileLists.some(key => next[key].some(entry => !entry.trim()))) throw new Error('Fill in or remove empty archive entries before saving.')
    const entryLinks = Object.values(next.entryDetails ?? {}).flatMap(entries => entries.flatMap(entry => [entry.link, entry.source]))
    if ([next.github, next.linkedin, ...next.links, ...entryLinks].some(url => url && !httpsUrl(url))) throw new Error('Portfolio and archive links must use a valid HTTPS URL.')
    const saved = useAccount(await dataFrom(requireSupabase().rpc('save_seeker', { p_username: account.username, p_data: json(next), p_avatar: json(avatar) })))
    if (realmWorld.getState().local) realmWorld.setState({ local: saved.avatar })
    setProfile(previous => previous === next ? saved.profile : previous)
    return saved
  }
  function publishProfile() {
    if (account.visibility === 'hidden') { task.setMessage('This profile is hidden by moderation and cannot be published.'); return }
    if (!profile.displayName.trim()) {
      openSection(0); task.setMessage('Add a display name before publishing.'); return
    }
    if (!window.confirm(account.visibility === 'public' || account.visibility === 'friends' ? 'Update your published portfolio with these changes?' : 'Publish this professional profile in the Online Realm?')) return
    void task.run(async () => {
      await save()
      useAccount(await dataFrom(requireSupabase().rpc('publish_seeker', { p_publish: true })))
      setPhotos(await listMedia('ascension-photos'))
    }, account.visibility === 'public' || account.visibility === 'friends' ? 'Published portfolio updated.' : 'Profile published.')
  }
  function changeVisibility(value: 'public' | 'friends' | 'private') {
    if (value !== 'private' && account.visibility === 'private') {
      task.setMessage('Publish your profile first, then choose who can view it.'); return
    }
    void task.run(async () => {
      useAccount(await dataFrom(requireSupabase().rpc('set_seeker_visibility', { p_visibility: value })))
    }, value === 'public' ? 'Portfolio is public.' : value === 'friends' ? 'Portfolio is friends-only.' : 'Portfolio is private.')
  }
  function updateDetails(key: DetailedArchive, index: number, field: keyof ArchiveDetail, value: string) {
    setProfile(previous => {
      const entries = previous[key].map((_, row) => {
        const detail = previous.entryDetails?.[key]?.[row] ?? {}
        return row === index ? { ...detail, [field]: value } : detail
      })
      return { ...previous, entryDetails: { ...previous.entryDetails, [key]: entries } }
    })
  }
  function removeEntry(key: typeof profileLists[number], index: number) {
    setProfile(previous => {
      const archive = detailedArchives.find(item => item === key)
      const next = { ...previous, [key]: previous[key].filter((_, row) => row !== index) }
      if (!archive) return next
      const entries = previous.entryDetails?.[archive]?.filter((_, row) => row !== index) ?? []
      return { ...next, entryDetails: { ...previous.entryDetails, [archive]: entries } }
    })
  }
  return <div className="studio">
    <div className="studio-overview">
      <div><h2>Build Your Portfolio</h2><p>@{account.username}</p></div>
      <div className="studio-meter"><label htmlFor="studio-progress">Profile progress <strong>{percent}%</strong></label>
        <progress id="studio-progress" value={draftCompleted} max={studioSections.length} />
        <small>{dirty ? `${completed} sections saved · ${draftCompleted} complete in editor` : `${completed} of ${studioSections.length} sections complete`}</small>
      </div>
      <p className="studio-visibility" data-visibility={account.visibility}>{account.visibility === 'public' ? 'Public' : account.visibility === 'friends' ? 'Friends Only' : account.visibility === 'hidden' ? 'Hidden by moderation' : 'Private Draft'}</p>
      <label className="studio-visibility-control">Visibility
        <select value={account.visibility === 'hidden' ? 'private' : account.visibility} disabled={task.busy || account.visibility === 'hidden'}
          onChange={event => changeVisibility(event.target.value as 'public' | 'friends' | 'private')}>
          <option value="private">Private — only you</option><option value="friends">Friends Only</option><option value="public">Public — everyone</option>
        </select>
      </label>
      <div className="studio-overview-actions">
        <button type="button" className="content-button" onClick={() => openSection(studioSections.findIndex(([key]) => key === 'review'))}>Review &amp; Publish</button>
        <button type="button" className="content-button content-button--primary" disabled={task.busy || account.visibility === 'hidden'} onClick={publishProfile}>
          {account.visibility === 'public' || account.visibility === 'friends' ? 'Update Published' : 'Publish Profile'}
        </button>
      </div>
      <button type="button" className="content-button studio-upload-shortcut" onClick={() => {
        const input = document.getElementById('studio-resume-file')
        input?.scrollIntoView({ block: 'center' }); input?.click()
      }}>Upload Résumé</button>
    </div>
    <div className="studio-layout">
    <nav className="studio-card studio-sections" aria-label="Seeker profile sections">
      <label className="realm-field studio-section-picker">Edit section<select value={sectionIndex} onChange={event => openSection(Number(event.target.value))}>
        {studioSections.map(([key, label], index) => <option value={index} key={key}>{label} · {draftProgress[key]}</option>)}
      </select></label>
      <div className="studio-section-list">
        {studioSections.map(([key, label], index) => <button type="button" key={key} aria-current={key === section ? 'step' : undefined} onClick={() => openSection(index)}>
          <span>{label}</span><small data-status={draftProgress[key]}>{draftProgress[key]}</small>
        </button>)}
      </div>
    </nav>
    <form className="studio-card studio-editor" onSubmit={event => { event.preventDefault(); void task.run(async () => { await save() }, 'Private draft saved.') }}>
      <header className="studio-editor-header">
        <div><h3 id="studio-section" tabIndex={-1} ref={sectionHeading}>{sectionTitle}</h3><p>{studioTips[section]}</p></div>
        <span className="studio-step" aria-label={`Section ${sectionIndex + 1} of ${studioSections.length}`}>{sectionIndex + 1} / {studioSections.length}</span>
      </header>
      <div className="studio-fields" key={section}>
      <div className="realm-grid">
        {profileFields.filter(([key]) => section === (key === 'bio' ? 'summary' : key === 'aspirations' ? 'vision' : key === 'github' || key === 'linkedin' ? 'links' : 'personal')).map(([key, label]) => <div key={key} id={key === 'aspirations' ? 'seeker-vision' : undefined}
          tabIndex={key === 'aspirations' ? -1 : undefined}><Field label={label} value={profile[key] ?? ''}
          change={value => setProfile(previous => ({ ...previous, [key]: value }))}
          max={key === 'bio' || key === 'aspirations' ? 2400 : key === 'github' || key === 'linkedin' ? 2048 : 160}
          multiline={key === 'bio' || key === 'aspirations'} /></div>)}
        {profileLists.filter(key => key === section).map(key => <fieldset className="realm-panel seeker-entry-list" key={key} ref={entryList} id={`seeker-${key}`} tabIndex={-1}>
          <legend>{profileLabels[key]}</legend>
          {!profile[key].length && <p>No entries yet. Add one here or import your résumé.</p>}
          <div className={key === 'skills' ? 'studio-skill-tags' : undefined}>
          {profile[key].map((value, index) => <div className="seeker-entry" key={index}>
            <div data-entry-title><Field label={`${profileLabels[key]} entry ${index + 1}`} value={value} max={key === 'links' ? 2048 : 300}
              change={next => setProfile(previous => ({ ...previous, [key]: previous[key].map((entry, row) => row === index ? next : entry) }))} /></div>
            {detailedArchives.filter(archive => archive === key).map(archive => <details key={archive} className="seeker-entry-details">
              <summary>Entry details</summary>
              {detailGroups[archive]
                .map(field => <Field key={field} label={field === 'context' && archive === 'education' ? 'Institution' : field === 'context' && archive === 'achievements' ? 'Issuer' : detailFields[field][0]}
                  max={detailFields[field][1]} multiline={detailFields[field][1] === 1000}
                  value={profile.entryDetails?.[archive]?.[index]?.[field] ?? ''}
                  change={next => updateDetails(archive, index, field, next)} />)}
            </details>)}
            <button type="button" className="quiet-button" aria-label={`Remove ${profileLabels[key]} entry ${index + 1}`}
              onClick={() => removeEntry(key, index)}>Remove</button>
          </div>)}
          </div>
          <button type="button" className="content-button" disabled={profile[key].length >= 16}
            onClick={() => { focusEntry.current = true; setProfile(previous => ({ ...previous, [key]: [...previous[key], ''] })) }}>Add Entry</button>
        </fieldset>)}
      </div>
      {section === 'avatar' && <fieldset className="realm-panel" id="seeker-avatar" tabIndex={-1}>
        <legend>Online appearance</legend>
        <Suspense fallback={<AvatarSwatch avatar={avatar} />}><StudioAvatar avatar={avatar} fallback={<AvatarSwatch avatar={avatar} />} /></Suspense>
        <div className="realm-grid">
          <Field label="Online display name" value={avatar.name} max={60} change={name => setAvatar(previous => ({ ...previous, name }))} />
          {(['robe','cloak'] as const).map(key => <label key={key} className="realm-field">{key === 'robe' ? 'Robe color' : 'Cloak color'}
            <input type="color" value={avatar[key]} onChange={event => setAvatar(previous => ({ ...previous, [key]: event.target.value }))} /></label>)}
          <label className="realm-field">Ornament<select value={avatar.accent} onChange={event => setAvatar(previous => ({ ...previous, accent: event.target.value as AvatarAppearance['accent'] }))}>
            {avatarAccents.map(item => <option key={item}>{item}</option>)}
          </select></label>
          <label className="realm-field">Preset<select value={avatar.preset} onChange={event => setAvatar(previous => ({ ...previous, preset: event.target.value as AvatarAppearance['preset'] }))}>
            {avatarPresets.map(item => <option key={item}>{item}</option>)}
          </select></label>
        </div>
      </fieldset>}
      {section === 'personal' && <div className="realm-panel">
        <label className="realm-field">Profile photo<input type="file" accept="image/jpeg,image/png,image/webp"
          onChange={event => setFile(event.currentTarget.files?.[0])} /></label>
        {profile.photo && <SeekerPhoto key={profile.photo} path={profile.photo} />}
        <div className="realm-actions"><button type="button" className="content-button" disabled={!file || task.busy} onClick={() => void task.run(async () => {
          if (!file) return
          const asset = await uploadMedia('ascension-photos', account.id, file, 'Profile photo')
          setProfile(previous => ({ ...previous, photo: `storage:${asset.path}` }))
          setPhotos(previous => [asset, ...previous])
          setFile(undefined)
        }, 'Photo attached to the draft.')}>Upload photo</button>
        {profile.photo && <button type="button" className="content-button" onClick={() => setProfile(previous => ({ ...previous, photo: '' }))}>Remove from draft</button>}</div>
        {photos.length > 0 && <details><summary>Manage uploaded photos</summary><ul className="realm-list">
          {photos.map(asset => <li key={asset.id}>
            <strong>{asset.label}</strong>{asset.published && ' · Published'}
            <div className="realm-actions"><button type="button" className="content-button" onClick={() =>
              setProfile(previous => ({ ...previous, photo: `storage:${asset.path}` }))}>Use in Draft</button>
              <button type="button" className="content-button" disabled={asset.published || task.busy} onClick={() => {
                if (!window.confirm('Permanently delete this uploaded photo?')) return
                void task.run(async () => {
                  await deleteMedia('ascension-photos', asset.path)
                  setPhotos(previous => previous.filter(photo => photo.id !== asset.id))
                  setProfile(previous => previous.photo === `storage:${asset.path}` ? { ...previous, photo: '' } : previous)
                }, 'Photo deleted.')
              }}>Delete</button></div>
          </li>)}
        </ul></details>}
      </div>}
      {section === 'review' && <><fieldset className="realm-panel">
        <legend>Portfolio Résumé</legend>
        <label className="realm-field">Portfolio visibility<select value={account.visibility === 'hidden' ? 'private' : account.visibility} disabled={task.busy || account.visibility === 'hidden'}
          onChange={event => changeVisibility(event.target.value as 'public' | 'friends' | 'private')}>
          <option value="private">Private — only me</option><option value="friends">Friends Only</option><option value="public">Public — everyone</option>
        </select></label>
        <p className="realm-help-copy">Friends Only portfolios are visible only to accepted friends. Changing to Private immediately seals the journey.</p>
        <label className="realm-field">Select a PDF to store with your portfolio<input type="file" accept="application/pdf,.pdf"
          onChange={event => setResumeFile(event.currentTarget.files?.[0])} /></label>
        <div className="realm-actions">
          <button type="button" className="content-button" disabled={!resumeFile || task.busy} onClick={() => void task.run(async () => {
            if (!resumeFile || !/\.pdf$/i.test(resumeFile.name) || resumeFile.size > 10 * 1024 * 1024 ||
              await resumeFile.slice(0, 5).text() !== '%PDF-') throw new Error('Choose a valid PDF of 10 MB or less.')
            const path = `${account.id}/${crypto.randomUUID()}.pdf`
            await dataFrom(requireSupabase().storage.from('ascension-seeker-resumes').upload(path, resumeFile, { contentType: 'application/pdf' }))
            setProfile(previous => ({ ...previous, resume: `storage:${path}` }))
            setResumeFile(undefined)
          }, 'PDF uploaded privately. Save the draft to keep it attached.')}>Store PDF and Attach to Draft</button>
          {profile.resume && <button type="button" className="content-button" onClick={() => setProfile(previous => ({ ...previous, resume: '' }))}>Detach from Draft</button>}
        </div>
        <p>{profile.resume ? 'A résumé PDF is attached.' : 'No résumé PDF attached.'} Review the PDF for private contact details before publishing.</p>
      </fieldset>
      <div className="realm-actions" id="seeker-settings" tabIndex={-1}>
        <button type="button" className="content-button" onClick={() => setPreview(value => !value)}>{preview ? 'Close Preview' : 'Preview Profile'}</button>
        <a className="content-button" href={`/${account.username}?preview=1`} target="_blank" rel="noreferrer">Preview Saved 3D Draft</a>
        <button type="button" className="content-button content-button--primary" disabled={task.busy || account.visibility === 'hidden'} onClick={publishProfile}>
          {account.visibility === 'public' || account.visibility === 'friends' ? 'Update Published' : 'Publish Profile'}
        </button>
        {(account.visibility === 'public' || account.visibility === 'friends') && <button type="button" className="content-button" disabled={task.busy} onClick={() => void task.run(async () => {
          useAccount(await dataFrom(requireSupabase().rpc('publish_seeker', { p_publish: false })))
          setPhotos(await listMedia('ascension-photos'))
        }, 'Profile unpublished.')}>Unpublish</button>}
      </div>
      {(account.visibility === 'public' || account.visibility === 'friends') && <div className="realm-actions">
        <a className="content-button" href={`/${account.username}`}>Open My Portfolio</a>
        <button type="button" className="content-button" onClick={() => void task.run(async () => {
          await navigator.clipboard.writeText(new URL(`/${account.username}`, location.origin).href)
        }, 'Portfolio link copied.')}>Copy Portfolio Link</button>
      </div>}
    {preview && <SeekerCard key={profile.photo} profile={profile} />}
    <div className="realm-actions">
      <button className="content-button" type="button" disabled={task.busy} onClick={() => {
        if (!window.confirm('Delete your public profile and private profile draft?')) return
        void task.run(async () => {
          await dataFrom(requireSupabase().rpc('delete_my_seeker_profile'))
          const next = useAccount(await dataFrom(requireSupabase().rpc('my_account')))
          setProfile(next.profile); setAvatar(next.avatar)
        }, 'Profile deleted.')
      }}>Delete Profile</button>
      <button className="content-button" type="button" disabled={task.busy || account.deletionRequested} onClick={() => {
        if (!window.confirm('Request deletion of your account?')) return
        void task.run(async () => {
          await dataFrom(requireSupabase().rpc('request_account_deletion'))
          useAccount(await dataFrom(requireSupabase().rpc('my_account')))
        }, 'Deletion request submitted.')
      }}>{account.deletionRequested ? 'Deletion Requested' : 'Request Account Deletion'}</button>
    </div>
    </>}
    </div>
    <div className="studio-actions">
      <button type="button" className="content-button" disabled={sectionIndex === 0} onClick={() => openSection(sectionIndex - 1)}>Back</button>
      <span role="status">{task.message || (dirty ? 'Unsaved changes' : 'Draft saved')}</span>
      <button className="content-button" disabled={task.busy}>{task.busy ? 'Saving…' : 'Save Draft'}</button>
      <button type="button" className="content-button content-button--primary studio-publish-action" disabled={task.busy || account.visibility === 'hidden'} onClick={publishProfile}>
        {account.visibility === 'public' || account.visibility === 'friends' ? 'Update Published' : 'Publish'}
      </button>
      {sectionIndex < studioSections.length - 1 && <button type="button" className="content-button content-button--primary" onClick={() => openSection(sectionIndex + 1)}>Next</button>}
    </div>
    </form>
    <aside className="studio-side">
      <div className="studio-card"><ResumeAutofill current={profile} accept={async next => {
        const saved = await save(next)
        setProfile(saved.profile)
      }} /></div>
      {suggestions.length > 0 && <section className="studio-card studio-next-steps"><h3>Continue Editing</h3>
        <ul>{suggestions.map(({ key, label, index }) => <li key={key}><button type="button" onClick={() => openSection(index)}><span>{label}</span><small>{draftProgress[key]}</small></button></li>)}</ul>
      </section>}
    </aside>
    </div>
  </div>
}

export function MeetSeeker({ id, close }: { id: string; close: () => void }) {
  const [profile, setProfile] = useState<Profile>()
  const [username, setUsername] = useState('')
  const [reason, setReason] = useState('')
  const [reporting, setReporting] = useState(false)
  const [relationship, setRelationship] = useState('none')
  const [loading, setLoading] = useState(true)
  const task = useTask()
  useEffect(() => {
    let valid = true
    void Promise.all([
      dataFrom(requireSupabase().from('seeker_publications').select('data,username').eq('id', id).maybeSingle()),
      friendStatus(id),
    ]).then(([result, status]) => {
      if (!valid) return
      if (result) { setProfile(parseProfile(result.data)); setUsername(result.username) }
      setRelationship(typeof status.status === 'string' ? status.status : 'none')
    }).catch(() => {}).finally(() => { if (valid) setLoading(false) })
    return () => { valid = false }
  }, [id])
  return <>
    {profile ? <SeekerCard profile={profile} /> : <p role="status">{loading ? 'Opening the profile…' : 'This profile is unavailable.'}</p>}
    <div className="realm-actions"><button className="content-button" type="button" onClick={close}>Close Profile</button>
      {relationship === 'none' && <button className="content-button content-button--primary" type="button" disabled={task.busy} onClick={() => void task.run(async () => {
        await dataFrom(requireSupabase().rpc('send_friend_request', { p_subject: id })); setRelationship('outgoing')
      }, 'Friend request sent.')}>Add Friend</button>}
      {relationship === 'outgoing' && <button className="quiet-button" type="button" disabled>Request Sent</button>}
      {relationship === 'incoming' && <button className="content-button" type="button" onClick={close}>Open Friends to Respond</button>}
      {relationship === 'friends' && <span className="realm-lead">Friends</span>}
      {relationship === 'blocked' && <button className="quiet-button" type="button" disabled={task.busy} onClick={() => void task.run(async () => {
        await dataFrom(requireSupabase().rpc('block_seeker', { p_subject: id, p_block: false })); setRelationship('none')
      }, 'Seeker unblocked.')}>Unblock</button>}
      {username && <><a className="content-button" href={`/${username}`}>View Portfolio Journey</a>
        <button className="content-button" type="button" onClick={() => void task.run(async () => {
          await navigator.clipboard.writeText(new URL(`/${username}`, location.origin).href)
        }, 'Portfolio link copied.')}>Copy Portfolio Link</button></>}
      {profile && <button className="content-button" type="button" onClick={() => setReporting(value => !value)}>Report Profile</button>}</div>
    {reporting && <form onSubmit={event => {
      event.preventDefault()
      if (reason.trim().length < 8) { task.setMessage('Enter at least eight characters.'); return }
      void task.run(async () => {
        await dataFrom(requireSupabase().rpc('report_seeker', { p_subject: id, p_reason: reason }))
        setReporting(false); setReason('')
      }, 'Report submitted for review.')
    }}>
      <Field value={reason} change={setReason} label="Why are you reporting this profile?" multiline max={500} required />
      <button className="content-button" disabled={task.busy}>Submit Report</button>
    </form>}
    {task.message && <p role="status">{task.message}</p>}
  </>
}
