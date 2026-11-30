/** Mirrors the server's response envelope. */
export interface ApiSuccess<T> {
  data: T
}

export interface ApiErrorBody {
  error: { code: string; message: string; details?: unknown }
}

export interface HealthData {
  status: 'ok'
  db: 'connected' | 'disconnected'
  uptime: number
}
