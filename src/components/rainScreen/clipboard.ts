'use client'

/**
 * Copy `text` with a hidden textarea when the async Clipboard API is missing
 * or rejects. Focus and selection are restored afterwards so keyboard and
 * screen-reader context stay where the user left them. Returns whether the
 * browser accepted the copy command.
 */
function legacyCopy(text: string): boolean {
  if (typeof document === 'undefined' || typeof window === 'undefined') return false

  const selection = window.getSelection()
  const savedRanges =
    selection && selection.rangeCount > 0
      ? Array.from({ length: selection.rangeCount }, (_, i) => selection.getRangeAt(i).cloneRange())
      : []
  const active = document.activeElement instanceof HTMLElement ? document.activeElement : null

  const ta = document.createElement('textarea')
  ta.value = text
  ta.readOnly = true
  ta.tabIndex = -1
  ta.style.position = 'fixed'
  ta.style.top = '0'
  ta.style.left = '0'
  ta.style.opacity = '0'
  ta.style.pointerEvents = 'none'

  let copied = false
  try {
    document.body.appendChild(ta)
    ta.focus({ preventScroll: true })
    ta.select()
    ta.setSelectionRange(0, text.length)
    copied = document.execCommand('copy')
  } catch {
    copied = false
  } finally {
    ta.remove()
    if (active && active !== document.body) {
      try {
        active.focus({ preventScroll: true })
      } catch {
        // Focus restoration is best-effort.
      }
    }
    if (selection) {
      try {
        selection.removeAllRanges()
        for (const range of savedRanges) selection.addRange(range)
      } catch {
        // A detached range or stale selection cannot be restored.
      }
    }
  }
  return copied
}

/**
 * Copy `text` to the clipboard: async Clipboard API in secure contexts, with
 * the hidden-textarea fallback when unavailable, rejected, or throwing.
 */
export async function copyText(text: string): Promise<boolean> {
  const canUseClipboard =
    typeof window !== 'undefined' &&
    window.isSecureContext &&
    typeof navigator !== 'undefined' &&
    typeof navigator.clipboard?.writeText === 'function'

  if (canUseClipboard) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      // Permission denied or not focused: try the legacy path.
    }
  }

  try {
    return legacyCopy(text)
  } catch {
    return false
  }
}
