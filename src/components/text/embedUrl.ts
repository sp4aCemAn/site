/**
 * Shared, strict URL classification for embeds (videos, images, frames).
 *
 * Rules:
 * - External URLs must be `https://` (http and other schemes are rejected).
 * - Video URLs are accepted only from known YouTube/Vimeo hosts; the video id
 *   is validated and the embed URL is rebuilt from it. A bare 11-character
 *   YouTube id is accepted everywhere (no `//` or scheme involved).
 * - Images must be local root-relative paths (`/path`, never `//`, `data:`, or
 *   backslashes). Remote image URLs are not accepted as images.
 * - Unknown URLs fall back to a `frame` embed only when they are safe https
 *   URLs; `GridEmbed` renders frame embeds with a strict sandbox.
 */

export type EmbedKind = 'video' | 'image' | 'frame'

export type VideoProvider = 'youtube' | 'vimeo'

export interface ResolvedEmbed {
  kind: EmbedKind
  url: string
  provider?: VideoProvider
}

const IMAGE_EXT_RE = /\.(png|jpe?g|gif|webp|avif|svg)$/i
const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/
const VIMEO_ID_RE = /^\d{1,12}$/
const CONTROL_OR_SPACE_RE = /[\u0000-\u0020\u007f]/
const HTTPS_RE = /^https:\/\//i

const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
  'www.youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
])

const VIMEO_HOSTS = new Set(['vimeo.com', 'www.vimeo.com', 'player.vimeo.com'])

function parseHttpsUrl(raw: string): URL | null {
  if (!HTTPS_RE.test(raw) || CONTROL_OR_SPACE_RE.test(raw) || raw.includes('\\')) return null
  try {
    const url = new URL(raw)
    if (url.protocol !== 'https:' || !url.hostname || url.port) return null
    if (url.username || url.password) return null
    return url
  } catch {
    return null
  }
}

function youtubeEmbed(id: string): ResolvedEmbed {
  return {
    kind: 'video',
    provider: 'youtube',
    url: `https://www.youtube-nocookie.com/embed/${id}`,
  }
}

function vimeoEmbed(id: string): ResolvedEmbed {
  return {
    kind: 'video',
    provider: 'vimeo',
    url: `https://player.vimeo.com/video/${id}`,
  }
}

function extractYouTubeId(url: URL, host: string): string | null {
  const segments = url.pathname.split('/').filter(Boolean)
  if (host === 'youtu.be' || host === 'www.youtu.be') {
    return segments.length === 1 && YOUTUBE_ID_RE.test(segments[0]) ? segments[0] : null
  }
  if (segments.length === 1 && segments[0] === 'watch') {
    const id = url.searchParams.get('v')
    return id !== null && YOUTUBE_ID_RE.test(id) ? id : null
  }
  if (
    segments.length === 2 &&
    (segments[0] === 'embed' || segments[0] === 'shorts' || segments[0] === 'live') &&
    YOUTUBE_ID_RE.test(segments[1])
  ) {
    return segments[1]
  }
  return null
}

function extractVimeoId(url: URL, host: string): string | null {
  const segments = url.pathname.split('/').filter(Boolean)
  if (host === 'player.vimeo.com') {
    return segments.length === 2 &&
      segments[0] === 'video' &&
      VIMEO_ID_RE.test(segments[1])
      ? segments[1]
      : null
  }
  if (segments.length === 1 && VIMEO_ID_RE.test(segments[0])) return segments[0]
  if (segments.length === 2 && segments[0] === 'video' && VIMEO_ID_RE.test(segments[1])) {
    return segments[1]
  }
  return null
}

/** Parse a YouTube/Vimeo URL (or bare 11-char YouTube id) into a safe embed. */
export function parseVideoEmbed(src: string): ResolvedEmbed | null {
  const raw = src.trim()
  if (!raw) return null
  if (!raw.includes('://')) {
    return YOUTUBE_ID_RE.test(raw) ? youtubeEmbed(raw) : null
  }
  const url = parseHttpsUrl(raw)
  if (!url) return null
  const host = url.hostname.toLowerCase()
  if (YOUTUBE_HOSTS.has(host)) {
    const id = extractYouTubeId(url, host)
    return id ? youtubeEmbed(id) : null
  }
  if (VIMEO_HOSTS.has(host)) {
    const id = extractVimeoId(url, host)
    return id ? vimeoEmbed(id) : null
  }
  return null
}

/** A local root-relative single-slash image path, with no authority tricks. */
export function isSafeImageSrc(src: string): boolean {
  return (
    src.startsWith('/') &&
    !src.startsWith('//') &&
    !src.includes('\\') &&
    !CONTROL_OR_SPACE_RE.test(src)
  )
}

/** True when the path component before `?`/`#` ends in a known image extension. */
export function hasImageExtension(src: string): boolean {
  const path = src.split(/[?#]/, 1)[0] ?? ''
  return IMAGE_EXT_RE.test(path)
}

function isSafeFrameUrl(src: string): boolean {
  return parseHttpsUrl(src) !== null
}

/** Work out what a `src` is and the safe URL a browser should actually load. */
export function resolveEmbed(src: string, kind?: EmbedKind): ResolvedEmbed | null {
  const raw = src.trim()
  if (!raw) return null
  if (kind === 'video') return parseVideoEmbed(raw)
  if (kind === 'image') return isSafeImageSrc(raw) ? { kind: 'image', url: raw } : null
  if (kind === 'frame') return isSafeFrameUrl(raw) ? { kind: 'frame', url: raw } : null

  const video = parseVideoEmbed(raw)
  if (video) return video
  if (isSafeImageSrc(raw)) return { kind: 'image', url: raw }
  if (isSafeFrameUrl(raw)) return { kind: 'frame', url: raw }
  return null
}
