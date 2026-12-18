import { classifyHref, hasControlOrSpace } from '@/utils/href'

const ANY_SCHEME_RE = /^[a-z][a-z0-9+.-]*:/i

/**
 * Resolve a public asset path under the site's basePath.
 *
 * - Absolute `http(s)://` URLs accepted by `classifyHref` pass through as-is.
 * - Root-relative paths (`/path`, single slash) gain the basePath prefix.
 * - Relative paths gain a single leading slash (and basePath).
 *
 * Inputs that could be rewritten into another origin or scheme are rejected
 * as `''` rather than repaired: empty strings, backslashes, control or space
 * characters, protocol-relative `//` paths, and non-http(s) schemes
 * (`data:`, `javascript:`, …).
 */
export const getPublicPath = (path: string): string => {
  const basePath = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/+$/, "");

  // Reject (do not silently rewrite) unsafe characters and protocol-relative
  // paths, matching classifyHref's posture.
  if (!path || hasControlOrSpace(path) || path.includes("\\")) return "";
  if (path.startsWith("//")) return "";

  // 1. If the path is already an absolute http(s) URL, return it as-is.
  if (/^https?:\/\//i.test(path)) {
    return classifyHref(path).kind === "external" ? path : "";
  }

  // 2. Any other scheme (data:, javascript:, mailto:, …) is not a public path.
  if (ANY_SCHEME_RE.test(path)) return "";

  // 3. If the path is absolute for the current domain (starts with /),
  //    prepend basePath on GitHub Pages.
  if (path.startsWith("/")) {
    return basePath ? `${basePath}${path}` : path;
  }

  // 4. Relative path: prefix basePath (or a single leading slash).
  return `${basePath}/${path}`;
};
