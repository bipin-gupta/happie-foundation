import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
import { ApiError } from '../services/api'

/** Fired when any request comes back 401 (e.g. the 8h session ended); AuthProvider listens. */
export const UNAUTHORIZED_EVENT = 'happie:unauthorized'

function onError(error: unknown) {
  if (error instanceof ApiError && error.status === 401) {
    window.dispatchEvent(new Event(UNAUTHORIZED_EVENT))
  }
}

export function createQueryClient(): QueryClient {
  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({
      onError,
      // Any successful admin change may alter what the public site shows,
      // so mark every public query stale. (Cheap: only active ones refetch.)
      onSuccess: () => client.invalidateQueries({ queryKey: ['public'] }),
    }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // Don't retry client errors (401/404/400); a network blip gets one retry.
        retry: (failureCount, error) =>
          !(error instanceof ApiError && error.status >= 400 && error.status < 500) && failureCount < 1,
        refetchOnWindowFocus: false,
      },
    },
  })
  return client
}
