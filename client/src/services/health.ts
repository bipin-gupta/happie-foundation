import type { HealthData } from '../types/api'
import { api } from './api'

export function getHealth(signal?: AbortSignal): Promise<HealthData> {
  return api.get<HealthData>('/health', { signal })
}
