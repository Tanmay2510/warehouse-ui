import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// The evaluator supplies the API URL under several names. The first non-empty one wins.
const API_URL_VARS = ['API_BASE_URL', 'VITE_API_BASE_URL', 'REACT_APP_API_BASE_URL'] as const

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // The '' prefix loads every variable: process.env first, then .env files.
  const env = loadEnv(mode, process.cwd(), '')

  const apiBaseUrl =
    API_URL_VARS.map((name) => env[name]?.trim()).find((value) => value)?.replace(/\/+$/, '') ?? ''

  const port = env.PORT ? Number(env.PORT) : undefined
  if (port !== undefined && !Number.isInteger(port)) {
    throw new Error(`PORT must be an integer, got "${env.PORT}"`)
  }
  const server = {
    host: env.HOST || undefined,
    port,
    // When a port is given, fail rather than silently moving to another one.
    strictPort: port !== undefined,
  }

  return {
    plugins: [react()],
    define: {
      'import.meta.env.VITE_API_BASE_URL': JSON.stringify(apiBaseUrl),
    },
    server,
    preview: server,
  }
})
