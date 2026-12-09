import { dataFrom, requireSupabase } from '../lib/supabase'
import { record, replaceMedia, storagePaths, text } from './documents'

export type MediaBucket = 'ascension-media' | 'ascension-photos'
export type Asset = { id: string; path: string; label: string; mime: string; published: boolean }
const permitted: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' }

function asset(value: unknown): Asset {
  const row = record(value)
  return { id: text(row.id), path: text(row.path), label: text(row.label), mime: text(row.mime), published: row.published === true }
}

export async function listMedia(bucket: MediaBucket) {
  const data = await dataFrom(requireSupabase().rpc('my_media', { p_bucket: bucket }))
  return Array.isArray(data) ? data.map(asset) : []
}

export async function uploadMedia(bucket: MediaBucket, owner: string, file: File, label: string) {
  const extension = permitted[file.type]
  const imageOnly = bucket === 'ascension-photos'
  if (!extension || (imageOnly && extension === 'pdf') || !file.size || file.size > (imageOnly ? 2 : 8) * 1024 * 1024) {
    throw new Error(imageOnly ? 'Choose a JPG, PNG, or WebP image up to 2 MB.' : 'Choose a JPG, PNG, WebP, or PDF up to 8 MB.')
  }
  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  const ascii = new TextDecoder().decode(header)
  const valid = extension === 'jpg' ? header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff
    : extension === 'png' ? header[0] === 0x89 && ascii.slice(1, 4) === 'PNG'
    : extension === 'webp' ? ascii.startsWith('RIFF') && ascii.slice(8, 12) === 'WEBP' : ascii.startsWith('%PDF-')
  if (!valid) throw new Error('The file contents do not match its format.')
  const client = requireSupabase()
  const path = `${owner}/${crypto.randomUUID()}.${extension}`
  await dataFrom(client.storage.from(bucket).upload(path, file, { contentType: file.type, upsert: false }))
  try {
    return asset(await dataFrom(client.rpc('register_media', { p_bucket: bucket, p_path: path, p_label: label.trim() || file.name.slice(0, 120) })))
  } catch (error) {
    await client.storage.from(bucket).remove([path])
    throw error
  }
}

export async function deleteMedia(bucket: MediaBucket, path: string) {
  const client = requireSupabase()
  const removed = await dataFrom(client.storage.from(bucket).remove([path]))
  if (!removed?.length) throw new Error('This file could not be removed. It may still be published.')
  await dataFrom(client.rpc('forget_media', { p_path: path }))
}

export async function withSignedMedia(value: unknown, bucket: MediaBucket) {
  const paths = storagePaths(value)
  if (!paths.length) return value
  const results = await dataFrom(requireSupabase().storage.from(bucket).createSignedUrls(paths, 300))
  return replaceMedia(value, new Map((results ?? []).flatMap(item => item.path && item.signedUrl ? [[item.path, item.signedUrl]] : [])))
}

export async function previewMedia(bucket: MediaBucket, path: string) {
  const signed = await dataFrom(requireSupabase().storage.from(bucket).createSignedUrl(path, 300))
  return signed?.signedUrl ?? ''
}
