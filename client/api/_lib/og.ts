/**
 * Open Graph helpers for link previews (WhatsApp, Facebook, X, Slack...).
 * Link-preview crawlers don't run JavaScript, so these tags must be in the
 * HTML the server sends. Self-contained (no imports from src/) because this
 * code runs as a Vercel function, not in the browser bundle.
 */

export interface OgMeta {
  title: string
  description: string
  url: string
  image?: string | null
  siteName: string
}

/** Markers in index.html around the default (site-wide) tags. */
export const OG_START = '<!-- og:start -->'
export const OG_END = '<!-- og:end -->'

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

/** Escapes text for use inside HTML text or a double-quoted attribute. */
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ESCAPES[char]!)
}

/** Collapses whitespace and cuts to `max` characters on a word boundary. */
export function excerpt(text: string, max = 200): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (clean.length <= max) return clean
  const cut = clean.lastIndexOf(' ', max)
  return `${clean.slice(0, cut > 0 ? cut : max)}…`
}

/**
 * 1200×630 JPEG is the size WhatsApp and Facebook display best (and small
 * enough for WhatsApp's ~300 KB preview limit with q_auto).
 */
export function ogImageUrl(url: string): string {
  const marker = '/image/upload/'
  const index = url.indexOf(marker)
  if (index === -1 || !url.includes('res.cloudinary.com')) return url
  const cut = index + marker.length
  return `${url.slice(0, cut)}c_fill,g_auto,w_1200,h_630,q_auto,f_jpg/${url.slice(cut)}`
}

export function buildOgTags(meta: OgMeta): string {
  const tag = (attr: 'property' | 'name', key: string, value: string) =>
    `<meta ${attr}="${key}" content="${escapeHtml(value)}" />`
  const tags = [
    tag('name', 'description', meta.description),
    tag('property', 'og:site_name', meta.siteName),
    tag('property', 'og:type', 'website'),
    tag('property', 'og:title', meta.title),
    tag('property', 'og:description', meta.description),
    tag('property', 'og:url', meta.url),
  ]
  if (meta.image) {
    const image = ogImageUrl(meta.image)
    tags.push(tag('property', 'og:image', image))
    if (image !== meta.image) {
      tags.push(tag('property', 'og:image:width', '1200'), tag('property', 'og:image:height', '630'))
    }
    tags.push(tag('name', 'twitter:card', 'summary_large_image'))
  } else {
    tags.push(tag('name', 'twitter:card', 'summary'))
  }
  tags.push(`<link rel="canonical" href="${escapeHtml(meta.url)}" />`)
  return tags.join('\n    ')
}

/** Replaces the default tags between the markers and the <title>. */
export function injectOgTags(html: string, meta: OgMeta, pageTitle: string): string {
  const start = html.indexOf(OG_START)
  const end = html.indexOf(OG_END)
  if (start === -1 || end === -1 || end < start) {
    throw new Error('index.html is missing the og:start / og:end markers')
  }
  const withTags = `${html.slice(0, start + OG_START.length)}\n    ${buildOgTags(meta)}\n    ${html.slice(end)}`
  return withTags.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(pageTitle)}</title>`)
}

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export interface OgEventOptions {
  /** Where to fetch the event JSON. Defaults to the site's own origin (/api/v1, via the Vercel rewrite). */
  apiOrigin?: string
  /** Canonical site URL, e.g. https://www.example.org. Defaults to the request origin. */
  siteUrl?: string
  fetchImpl?: typeof fetch
  timeoutMs?: number
}

interface PublicEvent {
  title: string
  description: string
  coverImage: { url: string } | null
}

const SITE_NAME = 'Happie Foundation'

/**
 * Serves index.html for /events/:slug with event-specific Open Graph tags.
 * Browsers get the normal SPA (same HTML, JS boots as usual); crawlers get
 * real tags. If the event can't be fetched, the default tags are kept.
 */
export async function handleOgEvent(request: Request, options: OgEventOptions = {}): Promise<Response> {
  const fetchImpl = options.fetchImpl ?? fetch
  const timeoutMs = options.timeoutMs ?? 3000
  const requestUrl = new URL(request.url)
  const origin = requestUrl.origin
  const slug = requestUrl.searchParams.get('slug') ?? ''
  const siteUrl = (options.siteUrl ?? origin).replace(/\/$/, '')
  const apiOrigin = (options.apiOrigin ?? origin).replace(/\/$/, '')

  const htmlResponse = await fetchImpl(`${origin}/index.html`, { signal: AbortSignal.timeout(timeoutMs) })
  const template = await htmlResponse.text()
  const respond = (html: string, status: number, cache: string) =>
    new Response(html, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': cache } })

  if (!SLUG.test(slug) || slug.length > 120) {
    return respond(template, 404, 'public, max-age=0, s-maxage=60')
  }

  try {
    const apiResponse = await fetchImpl(`${apiOrigin}/api/v1/events/${slug}?lang=en`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
    })
    if (apiResponse.status === 404) {
      // Not found / not published: the SPA shows its own "not available" page.
      return respond(template, 404, 'public, max-age=0, s-maxage=60')
    }
    if (!apiResponse.ok) throw new Error(`API responded ${apiResponse.status}`)

    const { data } = (await apiResponse.json()) as { data: PublicEvent }
    const description = excerpt(data.description) || SITE_NAME
    const html = injectOgTags(
      template,
      {
        title: data.title,
        description,
        url: `${siteUrl}/events/${slug}`,
        image: data.coverImage?.url ?? null,
        siteName: SITE_NAME,
      },
      `${data.title} | ${SITE_NAME}`,
    )
    // Edge-cache for 5 minutes; edits reach link previews within that time.
    return respond(html, 200, 'public, max-age=0, s-maxage=300, stale-while-revalidate=600')
  } catch (error) {
    console.error(JSON.stringify({ severity: 'WARNING', message: 'og-event: falling back to default tags', slug, error: String(error) }))
    return respond(template, 200, 'public, max-age=0, s-maxage=60')
  }
}
