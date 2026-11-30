export const MAX_IMAGE_BYTES = 5 * 1024 * 1024
export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const IMAGE_ACCEPT_ATTR = ACCEPTED_IMAGE_TYPES.join(',')

export type ImageFileProblem = 'type' | 'size'

/** Quick client-side check for a friendly message; the server re-checks the actual bytes. */
export function imageFileProblem(file: File): ImageFileProblem | null {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) return 'type'
  if (file.size > MAX_IMAGE_BYTES) return 'size'
  return null
}
