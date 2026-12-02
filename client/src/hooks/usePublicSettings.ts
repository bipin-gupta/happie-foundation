import { useQuery } from '@tanstack/react-query'
import { publicApi, publicKeys } from '../services/publicApi'
import { useLang } from './useLang'

/** Shared by the footer now and the Donate page later; cached for 5 minutes. */
export function usePublicSettings() {
  const lang = useLang()
  return useQuery({
    queryKey: publicKeys.settings(lang),
    queryFn: () => publicApi.settings(lang),
    staleTime: 5 * 60_000,
  })
}
