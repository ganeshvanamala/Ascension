import type { Json } from '../lib/database.types'

export const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
export const storagePathPattern = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(?:jpg|png|webp|pdf)$/

export function record(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : {}
}

export function text(value: unknown, limit = 5000) {
  return typeof value === 'string' ? value.slice(0, limit) : ''
}

export function stringList(value: unknown) {
  return Array.isArray(value) ? value.slice(0, 200).flatMap(item => typeof item === 'string' ? [item.slice(0, 1200)] : []) : []
}

export function httpsUrl(value: unknown) {
  if (typeof value !== 'string' || !value.startsWith('https://') || value.length > 2048 || /[\\\s<>"]/.test(value)) return undefined
  try {
    const url = new URL(value)
    return url.username || url.password ? undefined : url.href
  } catch { return undefined }
}

export function json(value: unknown): Json {
  return JSON.parse(JSON.stringify(value)) as Json
}

export function storagePaths(value: unknown) {
  const paths = new Set<string>()
  function collect(part: unknown) {
    if (typeof part === 'string') {
      if (part.startsWith('storage:') && storagePathPattern.test(part.slice(8))) paths.add(part.slice(8))
    } else if (Array.isArray(part)) part.forEach(collect)
    else Object.values(record(part)).forEach(collect)
  }
  collect(value)
  return [...paths]
}

export function replaceMedia(value: unknown, urls: ReadonlyMap<string, string>): unknown {
  if (typeof value === 'string') return value.startsWith('storage:') ? (urls.get(value.slice(8)) ?? '') : value
  if (Array.isArray(value)) return value.map(item => replaceMedia(item, urls))
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, replaceMedia(item, urls)]))
  }
  return value
}
