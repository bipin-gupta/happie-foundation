import { useEffect, useState } from 'react'
import { getHealth } from '../services/health'
import type { HealthData } from '../types/api'

export type ApiHealthState =
  | { status: 'checking' }
  | { status: 'ok'; db: HealthData['db'] }
  | { status: 'unreachable' }

export function useApiHealth(): ApiHealthState {
  const [state, setState] = useState<ApiHealthState>({ status: 'checking' })

  useEffect(() => {
    const controller = new AbortController()
    getHealth(controller.signal)
      .then((health) => setState({ status: 'ok', db: health.db }))
      .catch(() => {
        if (!controller.signal.aborted) setState({ status: 'unreachable' })
      })
    return () => controller.abort()
  }, [])

  return state
}
