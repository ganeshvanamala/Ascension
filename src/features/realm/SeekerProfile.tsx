import { useEffect, useState } from 'react'
import { dataFrom, requireSupabase } from '../../lib/supabase'
import { httpsUrl, json } from '../../services/documents'
import { deleteMedia, listMedia, previewMedia, uploadMedia } from '../../services/media'
import type { Asset } from '../../services/media'
import { Field, useTask } from '../../ui/realmControls'
import { accentColors, avatarAccents, avatarPresets, detailedArchives, parseAccount, parseProfile, profileLabels, profileLists } from './accountData'
import type { Account, ArchiveDetail, AvatarAppearance, DetailedArchive, SeekerProfile as Profile } from './accountData'
import { ResumeAutofill } from './ResumeAutofill'

function AvatarSwatch({ avatar }: { avatar: AvatarAppearance }) {
  return <div className="realm-avatar-swatch" aria-label="Avatar colors" role="img"
    style={{ background: `radial-gradient(ellipse at 50% 21%, ${avatar.cloak} 0 15%, transparent 16%), conic-gradient(from 115deg at 50% 30%, transparent 0deg, ${avatar.robe} 10deg 121deg, transparent 131deg), #18131f`,
      borderColor: accentColors[avatar.accent] }} />
}

export function SeekerCard({ profile }: { profile: Profile }) {
  const [picture, setPicture] = useState('')
  useEffect(() => {
    if (!profile.photo.startsWith('storage:')) return
    let valid = true
    void previewMedia('ascension-photos', profile.photo.slice(8)).then(url => { if (valid) setPicture(url) }).catch(() => {})
    return () => { valid = false }
  }, [profile.photo])
  const socials = [{ href: httpsUrl(profile.github), label: 'GitHub' }, { href: httpsUrl(profile.linkedin), label: 'LinkedIn' },
    ...profile.links.map(link => ({ href: httpsUrl(link), label: 'Portfolio link' }))]
  return <article className="seeker-card">
    {picture && <img className="seeker-photo" src={picture} alt="" />}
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
  ['bio', 'Biography'], ['aspirations', 'Career aspirations'], ['github', 'GitHub URL'], ['linkedin', 'LinkedIn URL'],
] as const

export function SeekerProfile({ account, update }: { account: Account; update: (next: Account) => void }) {
  const [profile, setProfile] = useState(account.profile)
  const [avatar, setAvatar] = useState(account.avatar)
  const [preview, setPreview] = useState(false)
  const [file, setFile] = useState<File>()
  const [resumeFile, setResumeFile] = useState<File>()
  const [photos, setPhotos] = useState<Asset[]>([])
  const task = useTask()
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
    return useAccount(await dataFrom(requireSupabase().rpc('save_seeker', { p_username: account.username, p_data: json(next), p_avatar: json(avatar) })))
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
  return <div className="seeker-editor">
    <nav className="seeker-editor-nav" aria-label="Seeker profile sections">
      {[['overview', 'Overview'], ['personal', 'Personal Details'], ...profileLists.filter(key => key !== 'links').map(key => [key, profileLabels[key]]),
        ['vision', 'Career Vision'], ['avatar', 'Avatar Customization'], ['settings', 'Settings']].map(([key, label]) =>
        <button type="button" key={key} onClick={() => document.getElementById(`seeker-${key}`)?.focus()}>{label}</button>)}
    </nav>
    <div className="realm-form">
    <p id="seeker-overview" tabIndex={-1}>Visibility · {account.visibility === 'published' ? 'Published' : account.visibility === 'hidden' ? 'Hidden by moderation' : 'Private'}</p>
    <form onSubmit={event => { event.preventDefault(); void task.run(async () => { await save() }, 'Private draft saved.') }}>
      <div className="realm-grid">
        <p id="seeker-personal" tabIndex={-1}>Username <strong>@{account.username}</strong></p>
        {profileFields.map(([key, label]) => <div key={key} id={key === 'aspirations' ? 'seeker-vision' : undefined}
          tabIndex={key === 'aspirations' ? -1 : undefined}><Field label={label} value={profile[key]}
          change={value => setProfile(previous => ({ ...previous, [key]: value }))}
          max={key === 'bio' || key === 'aspirations' ? 2400 : key === 'github' || key === 'linkedin' ? 2048 : 160}
          multiline={key === 'bio' || key === 'aspirations'} /></div>)}
        {profileLists.map(key => <fieldset className="realm-panel seeker-entry-list" key={key} id={`seeker-${key}`} tabIndex={-1}>
          <legend>{profileLabels[key]}</legend>
          {profile[key].map((value, index) => <div className="seeker-entry" key={index}>
            <Field label={`${profileLabels[key]} entry ${index + 1}`} value={value} max={key === 'links' ? 2048 : 300}
              change={next => setProfile(previous => ({ ...previous, [key]: previous[key].map((entry, row) => row === index ? next : entry) }))} />
            {detailedArchives.filter(archive => archive === key).map(archive => <details key={archive} className="seeker-entry-details">
              <summary>Entry details</summary>
              {([['context','Organization or role',160], ['dates','Dates',160], ['description','Description',1000], ['link','Related HTTPS link',2048]] as const)
                .map(([field, label, max]) => <Field key={field} label={label} max={max} multiline={field === 'description'}
                  value={profile.entryDetails?.[archive]?.[index]?.[field] ?? ''}
                  change={next => updateDetails(archive, index, field, next)} />)}
            </details>)}
            <button type="button" className="quiet-button" aria-label={`Remove ${profileLabels[key]} entry ${index + 1}`}
              onClick={() => removeEntry(key, index)}>Remove</button>
          </div>)}
          <button type="button" className="content-button" disabled={profile[key].length >= 16}
            onClick={() => setProfile(previous => ({ ...previous, [key]: [...previous[key], ''] }))}>Add Entry</button>
        </fieldset>)}
      </div>
      <fieldset className="realm-panel" id="seeker-avatar" tabIndex={-1}>
        <legend>Online appearance</legend>
        <AvatarSwatch avatar={avatar} />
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
      </fieldset>
      <div className="realm-panel">
        <label className="realm-field">Profile photo<input type="file" accept="image/jpeg,image/png,image/webp"
          onChange={event => setFile(event.currentTarget.files?.[0])} /></label>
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
      </div>
      <fieldset className="realm-panel">
        <legend>Portfolio Résumé</legend>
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
        <button className="content-button content-button--primary" disabled={task.busy}>Save Draft</button>
        <button type="button" className="content-button" onClick={() => setPreview(value => !value)}>{preview ? 'Close Preview' : 'Preview Profile'}</button>
        <a className="content-button" href={`/${account.username}?preview=1`} target="_blank" rel="noreferrer">Preview Saved 3D Draft</a>
        <button type="button" className="content-button" disabled={task.busy || account.visibility === 'hidden'} onClick={() => {
          if (!window.confirm('Publish this professional profile in the Online Realm?')) return
          void task.run(async () => {
            await save()
            useAccount(await dataFrom(requireSupabase().rpc('publish_seeker', { p_publish: true })))
            setPhotos(await listMedia('ascension-photos'))
          }, 'Profile published.')
        }}>Publish Profile</button>
        {account.visibility === 'published' && <button type="button" className="content-button" disabled={task.busy} onClick={() => void task.run(async () => {
          useAccount(await dataFrom(requireSupabase().rpc('publish_seeker', { p_publish: false })))
          setPhotos(await listMedia('ascension-photos'))
        }, 'Profile unpublished.')}>Unpublish</button>}
      </div>
      {account.visibility === 'published' && <div className="realm-actions">
        <a className="content-button" href={`/${account.username}`}>Open My Portfolio</a>
        <button type="button" className="content-button" onClick={() => void task.run(async () => {
          await navigator.clipboard.writeText(new URL(`/${account.username}`, location.origin).href)
        }, 'Portfolio link copied.')}>Copy Portfolio Link</button>
      </div>}
    </form>
    <details><summary>Résumé Autofill</summary><ResumeAutofill current={profile} accept={async next => {
      await save(next)
      setProfile(next)
    }} /></details>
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
    {task.message && <p role="status">{task.message}</p>}
    </div>
  </div>
}

export function MeetSeeker({ id, close }: { id: string; close: () => void }) {
  const [profile, setProfile] = useState<Profile>()
  const [username, setUsername] = useState('')
  const [reason, setReason] = useState('')
  const [reporting, setReporting] = useState(false)
  const [loading, setLoading] = useState(true)
  const task = useTask()
  useEffect(() => {
    let valid = true
    void dataFrom(requireSupabase().from('seeker_publications').select('data,username').eq('id', id).maybeSingle()).then(result => {
      if (valid && result) { setProfile(parseProfile(result.data)); setUsername(result.username) }
    }).catch(() => {}).finally(() => { if (valid) setLoading(false) })
    return () => { valid = false }
  }, [id])
  return <>
    {profile ? <SeekerCard profile={profile} /> : <p role="status">{loading ? 'Opening the profile…' : 'This profile is unavailable.'}</p>}
    <div className="realm-actions"><button className="content-button" type="button" onClick={close}>Close Profile</button>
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
