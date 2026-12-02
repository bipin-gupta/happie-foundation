import { describe, expect, it } from 'vitest'
import { createQueryClient } from './queryClient'

describe('query client', () => {
  it('marks public data stale after any successful admin mutation', async () => {
    const client = createQueryClient()
    client.setQueryData(['public', 'events', 'upcoming', 'en'], { items: [] })
    client.setQueryData(['admin', 'stats'], {})

    await client.getMutationCache().build(client, { mutationFn: async () => 'ok' }).execute(undefined)

    expect(client.getQueryState(['public', 'events', 'upcoming', 'en'])?.isInvalidated).toBe(true)
    expect(client.getQueryState(['admin', 'stats'])?.isInvalidated).toBe(false)
  })
})
