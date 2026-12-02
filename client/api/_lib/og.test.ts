import { describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { buildOgTags, escapeHtml, excerpt, handleOgEvent, injectOgTags, ogImageUrl } from './og.js'

/** The real index.html, as built by Vite (markers included). */
const INDEX_HTML = readFileSync(fileURLToPath(new URL('../../index.html', import.meta.url)), 'utf8')

const CLOUDINARY = 'https://res.cloudinary.com/demo/image/upload/v1/happie/events/cover.jpg'

function metaContent(html: string, key: string): string | undefined {
  const match = new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)"`).exec(html)
  return match?.[1]
}

function fakeFetch(event: unknown, status = 200) {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input)
    if (url.endsWith('/index.html')) return new Response(INDEX_HTML)
    if (url.includes('/api/v1/events/')) {
      return status === 200 ? Response.json({ data: event }) : Response.json({ error: { code: 'X', message: 'x' } }, { status })
    }
    throw new Error(`unexpected fetch ${url}`)
  }) as unknown as typeof fetch
}

const EVENT = {
  title: 'Tree Planting Drive',
  description: 'Join us   to plant trees.\n\nBring water.',
  coverImage: { url: CLOUDINARY },
}

describe('helpers', () => {
  it('escapes HTML special characters', () => {
    expect(escapeHtml(`"><script>alert('x')</script>&`)).toBe('&quot;&gt;&lt;script&gt;alert(&#39;x&#39;)&lt;/script&gt;&amp;')
  })

  it('collapses whitespace and cuts on a word boundary', () => {
    expect(excerpt('a  b\n\nc')).toBe('a b c')
    expect(excerpt('word '.repeat(100), 20)).toBe('word word word word…')
  })

  it('sizes Cloudinary images for previews and leaves other URLs alone', () => {
    expect(ogImageUrl(CLOUDINARY)).toBe(
      'https://res.cloudinary.com/demo/image/upload/c_fill,g_auto,w_1200,h_630,q_auto,f_jpg/v1/happie/events/cover.jpg',
    )
    expect(ogImageUrl('https://placehold.co/800x600')).toBe('https://placehold.co/800x600')
  })

  it('uses a large-image card only when there is an image', () => {
    const base = { title: 't', description: 'd', url: 'https://x/e', siteName: 's' }
    expect(buildOgTags({ ...base, image: CLOUDINARY })).toContain('summary_large_image')
    expect(buildOgTags(base)).toContain('content="summary"')
    expect(buildOgTags(base)).not.toContain('og:image')
  })

  it('replaces only the default tags and the title', () => {
    const html = injectOgTags(INDEX_HTML, { title: 'T', description: 'D', url: 'https://x/e', siteName: 'S' }, 'T | S')
    expect(html).toContain('<title>T | S</title>')
    expect(metaContent(html, 'og:title')).toBe('T')
    expect(html.match(/og:title/g)).toHaveLength(1) // defaults removed, not duplicated
    expect(html).toContain('<div id="root"></div>') // rest of the page untouched
  })

  it('fails loudly if index.html loses its markers', () => {
    expect(() => injectOgTags('<html></html>', { title: 't', description: 'd', url: 'u', siteName: 's' }, 't')).toThrow(/markers/)
  })
})

describe('handleOgEvent (what a link-preview bot receives, no JavaScript)', () => {
  const request = (slug: string) => new Request(`https://site.example/api/og-event?slug=${slug}`)

  it('puts og:title, og:description and og:image in the HTML for a published event', async () => {
    const fetchImpl = fakeFetch(EVENT)
    const res = await handleOgEvent(request('tree-planting-drive'), { fetchImpl })
    const html = await res.text()

    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('text/html; charset=utf-8')
    expect(res.headers.get('cache-control')).toContain('s-maxage=300')
    expect(metaContent(html, 'og:title')).toBe('Tree Planting Drive')
    expect(metaContent(html, 'og:description')).toBe('Join us to plant trees. Bring water.')
    expect(metaContent(html, 'og:image')).toBe(ogImageUrl(CLOUDINARY))
    expect(metaContent(html, 'og:url')).toBe('https://site.example/events/tree-planting-drive')
    expect(html).toContain('<title>Tree Planting Drive | Happie Foundation</title>')
    expect(html).toContain('<script type="module"') // still the normal SPA for browsers
  })

  it('fetches the event in English from the configured API origin', async () => {
    const fetchImpl = fakeFetch(EVENT)
    await handleOgEvent(request('tree-planting-drive'), { fetchImpl, apiOrigin: 'https://api.example/', siteUrl: 'https://www.example.org' })
    expect(vi.mocked(fetchImpl).mock.calls.map(([u]) => String(u))).toContain(
      'https://api.example/api/v1/events/tree-planting-drive?lang=en',
    )
  })

  it('escapes hostile event text so it cannot break out of the tag', async () => {
    const res = await handleOgEvent(request('x'), {
      fetchImpl: fakeFetch({ ...EVENT, title: '"><script>alert(1)</script>' }),
    })
    const html = await res.text()
    expect(html).not.toContain('<script>alert(1)</script>')
    expect(metaContent(html, 'og:title')).toBe('&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;')
  })

  it('returns 404 with the default tags for an unknown or unpublished event', async () => {
    const res = await handleOgEvent(request('missing'), { fetchImpl: fakeFetch(null, 404) })
    const html = await res.text()
    expect(res.status).toBe(404)
    expect(metaContent(html, 'og:title')).toBe('Happie Foundation')
  })

  it('rejects malformed slugs without calling the API', async () => {
    const fetchImpl = fakeFetch(EVENT)
    const res = await handleOgEvent(request(encodeURIComponent('../admin')), { fetchImpl })
    expect(res.status).toBe(404)
    expect(vi.mocked(fetchImpl).mock.calls.some(([u]) => String(u).includes('/api/v1/'))).toBe(false)
  })

  it('falls back to the default tags (200) if the API is down', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const res = await handleOgEvent(request('tree-planting-drive'), { fetchImpl: fakeFetch(null, 503) })
    const html = await res.text()
    expect(res.status).toBe(200)
    expect(metaContent(html, 'og:title')).toBe('Happie Foundation')
    expect(res.headers.get('cache-control')).toContain('s-maxage=60')
  })
})
