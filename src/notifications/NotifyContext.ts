import { createContext, useContext } from 'react'

export type NotifySeverity = 'success' | 'error' | 'info' | 'warning'

export type Notify = (message: string, severity?: NotifySeverity) => void

export const NotifyContext = createContext<Notify | null>(null)

/** Show a short message in a snackbar, e.g. the outcome of a load or unload. */
export function useNotify(): Notify {
  const notify = useContext(NotifyContext)
  if (!notify) throw new Error('useNotify must be used inside <NotificationProvider>')
  return notify
}
