/**
 * Link attributes for addresses on other hosts (016 FR-003): they open in a new browser tab, so
 * the installed app stays where it was. Addresses on this host (downloads, app pages) are
 * returned unchanged, without a target.
 *
 * Login redirects to the bank or broker that must come back to this app (callback) are not
 * links and keep using `window.location.assign`.
 */
export interface ExternalLinkAttrs {
  href: string
  target?: '_blank'
  rel?: 'noopener noreferrer'
}

export function isExternalUrl(url: string, origin: string): boolean {
  try {
    return new URL(url, origin).origin !== origin
  } catch {
    return false
  }
}

export function externalLink(url: string, origin = currentOrigin()): ExternalLinkAttrs {
  return isExternalUrl(url, origin)
    ? { href: url, target: '_blank', rel: 'noopener noreferrer' }
    : { href: url }
}

function currentOrigin(): string {
  return typeof window === 'undefined' ? 'http://localhost' : window.location.origin
}
