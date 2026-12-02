/**
 * Adds a Cloudinary delivery transformation to an image URL, e.g.
 *   .../image/upload/v123/happie/x.jpg → .../image/upload/w_600,c_limit,q_auto,f_auto/v123/happie/x.jpg
 * so phones download a right-sized, modern-format image instead of the original.
 * Non-Cloudinary URLs (e.g. seed placeholders) are returned unchanged.
 */
export function cloudinaryUrl(url: string, transformation: string): string {
  const marker = '/image/upload/'
  const index = url.indexOf(marker)
  if (index === -1 || !url.includes('res.cloudinary.com')) return url
  const cut = index + marker.length
  return `${url.slice(0, cut)}${transformation}/${url.slice(cut)}`
}

export const IMAGE_SIZES = {
  card: 'w_600,h_450,c_fill,q_auto,f_auto',
  hero: 'w_1200,c_limit,q_auto,f_auto',
  thumb: 'w_400,h_400,c_fill,q_auto,f_auto',
  full: 'w_1600,c_limit,q_auto,f_auto',
} as const
