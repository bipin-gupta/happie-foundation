#!/usr/bin/env node
/**
 * Checks that an event page serves Open Graph tags WITHOUT JavaScript,
 * the way WhatsApp's link-preview bot sees it.
 *
 *   node scripts/check-og.mjs https://www.example.org tree-planting-drive
 */
const [base, slug] = process.argv.slice(2)
if (!base || !slug) {
  console.error('Usage: node scripts/check-og.mjs <site-url> <event-slug>')
  process.exit(2)
}

const url = `${base.replace(/\/$/, '')}/events/${slug}`
const response = await fetch(url, { headers: { 'User-Agent': 'WhatsApp/2.24 A' } })
const html = await response.text()
const read = (key) => new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)"`).exec(html)?.[1]

console.log(`GET ${url} → ${response.status}`)
let ok = response.ok
for (const key of ['og:title', 'og:description', 'og:image', 'og:url']) {
  const value = read(key)
  console.log(`  ${value ? '✓' : '✗'} ${key}: ${value ?? '(missing)'}`)
  if (!value && key !== 'og:image') ok = false
}
if (!read('og:image')) console.log('  (no og:image: the event has no cover image)')
process.exit(ok ? 0 : 1)
