import { QueryClient } from '@tanstack/react-query'
import { isApiError } from '../api/client'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // A 4xx won't succeed on retry (bad input, no permission, not found). Network errors and
      // 5xx get two more tries.
      retry: (failureCount, error) => {
        if (isApiError(error) && error.status >= 400 && error.status < 500) return false
        return failureCount < 2
      },
    },
    mutations: {
      retry: false,
    },
  },
})
