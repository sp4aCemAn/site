/**
 * Shared href classification/sanitisation for painted links.
 *
 * Allowed:
 * - `http://` / `https://` absolute URLs (external, opened in a new tab).
 * - `mailto:` addresses (email).
 * - Single-slash root-relative paths (`/...`, never `//` or `/\`).
 *
 * Everything else (`javascript:`, `data:`, `vbscript:`, protocol-relative
 * `//host`, bare relative paths, control characters) is rejected as `unsafe`.
 */

export type HrefKind = 'internal' | 'external' | 'email' | 'unsafe'

export interface HrefInfo {
  kind: HrefKind
  href: string
}

const EXTERNAL_RE = /^https?:\/\//i
const MAILTO_RE = /^mailto:/i
const CONTROL_OR_SPACE_RE = /[\u0000-\u0020\u007f]/

/** Control characters and spaces are rejected in URLs; shared with embed validation. */
export function hasControlOrSpace(value: string): boolean {
  return CONTROL_OR_SPACE_RE.test(value)
}

export function classifyHref(raw: string): HrefInfo {
  const href = raw.trim()
  if (!href || hasControlOrSpace(href) || href.includes('\\')) {
    return { kind: 'unsafe', href: '' }
  }
  if (EXTERNAL_RE.test(href)) {
    try {
      const url = new URL(href)
      if (
        (url.protocol === 'http:' || url.protocol === 'https:') &&
        url.hostname &&
        !url.username &&
        !url.password
      ) {
        return { kind: 'external', href }
      }
    } catch {
      // fall through to unsafe
    }
    return { kind: 'unsafe', href: '' }
  }
  if (MAILTO_RE.test(href)) {
    return /^mailto:[^@\s]+@[^@\s]+$/i.test(href)
      ? { kind: 'email', href }
      : { kind: 'unsafe', href: '' }
  }
  if (href.startsWith('/') && !href.startsWith('//')) {
    return { kind: 'internal', href }
  }
  return { kind: 'unsafe', href: '' }
}

/** True for safe http(s)/mailto links (anything that leaves the site). */
export function isExternalHref(raw: string | undefined): boolean {
  if (!raw) return false
  const info = classifyHref(raw)
  return info.kind === 'external' || info.kind === 'email'
}
