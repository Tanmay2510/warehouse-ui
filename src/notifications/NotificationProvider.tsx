import { Alert, Snackbar } from '@mui/material'
import { useCallback, useState, type ReactNode } from 'react'
import { NotifyContext, type Notify, type NotifySeverity } from './NotifyContext'

interface Message {
  id: number
  text: string
  severity: NotifySeverity
}

/** One snackbar at a time; a new message replaces the current one. */
export function NotificationProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<Message | null>(null)
  const [open, setOpen] = useState(false)

  const notify = useCallback<Notify>((text, severity = 'success') => {
    setMessage({ id: Date.now(), text, severity })
    setOpen(true)
  }, [])

  return (
    <NotifyContext.Provider value={notify}>
      {children}
      <Snackbar
        key={message?.id}
        open={open}
        // Errors stay longer than successes, but not forever: an old error shouldn't linger
        // under an unrelated dialog.
        autoHideDuration={message?.severity === 'error' ? 10_000 : 6000}
        onClose={(_, reason) => {
          if (reason !== 'clickaway') setOpen(false)
        }}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        {message ? (
          <Alert
            severity={message.severity}
            variant="filled"
            onClose={() => setOpen(false)}
            data-testid="notification"
            sx={{ width: '100%', maxWidth: 560 }}
          >
            {message.text}
          </Alert>
        ) : undefined}
      </Snackbar>
    </NotifyContext.Provider>
  )
}
