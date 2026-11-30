import { useContext } from 'react'
import { ConfirmContext, type ConfirmFn } from '../components/feedback/confirmContext'

export function useConfirm(): ConfirmFn {
  const value = useContext(ConfirmContext)
  if (!value) throw new Error('useConfirm must be used inside <ConfirmProvider>')
  return value
}
