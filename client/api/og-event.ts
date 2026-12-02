import { handleOgEvent } from './_lib/og.js'

/**
 * Vercel function: /events/:slug is rewritten here (see vercel.json).
 * Env (Vercel project settings, server-side only, never exposed to the browser):
 *   API_ORIGIN  optional, e.g. https://happie-api-xxxx-el.a.run.app (skips the extra hop via the /api rewrite)
 *   SITE_URL    optional canonical origin, e.g. https://www.<domain>
 */
export async function GET(request: Request): Promise<Response> {
  return handleOgEvent(request, {
    apiOrigin: process.env.API_ORIGIN || undefined,
    siteUrl: process.env.SITE_URL || undefined,
  })
}
