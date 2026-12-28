import { defineConfig } from 'vitest/config'  // Keep this for test config
import react from '@vitejs/plugin-react'
import { loadEnv, type Plugin } from 'vite'
import fs from 'node:fs'
import { createServer as createSecureServer } from 'node:https'
import type { Socket } from 'node:net'
import { randomUUID } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'

// Backend that the dev proxy forwards to (same value the app uses directly on localhost).
const apiUrl =
  loadEnv('development', process.cwd(), '').VITE_API_URL || 'http://122.166.169.82:7091/api'

const hasCertificate = () => fs.existsSync('certs/dev.crt') && fs.existsSync('certs/dev.key')

// `pnpm dev:https` (mode "https") serves over TLS, which browsers require for camera access.
function httpsOptions() {
  if (!hasCertificate()) {
    throw new Error('HTTPS certificate not found. Run `pnpm cert:generate` first.')
  }
  return { cert: fs.readFileSync('certs/dev.crt'), key: fs.readFileSync('certs/dev.key') }
}

// Carries the login from the http page to the https page (see src/utils/httpsHandoff.ts).
// Held in memory only; a code works once, for 2 minutes, from the same device, over https.
function httpsHandoff() {
  const pending = new Map<string, { body: string; ip?: string; expires: number }>()
  return (req: IncomingMessage, res: ServerResponse) => {
    const reply = (status: number, body = '') => {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      res.end(body)
    }
    // Same-origin requests only.
    const origin = req.headers.origin
    if (req.method !== 'POST' || !origin || new URL(origin).host !== req.headers.host) return reply(403)

    const chunks: Buffer[] = []
    let size = 0
    req.on('data', (chunk: Buffer) => {
      size += chunk.length
      if (size > 12 * 1024 * 1024) req.destroy()
      else chunks.push(chunk)
    })
    req.on('end', () => {
      for (const [code, entry] of pending) if (entry.expires < Date.now()) pending.delete(code)
      const body = Buffer.concat(chunks).toString('utf8')
      const ip = req.socket.remoteAddress

      if (req.url !== '/redeem') {
        const code = randomUUID()
        pending.set(code, { body, ip, expires: Date.now() + 120_000 })
        return reply(200, JSON.stringify({ code }))
      }

      let code = ''
      try {
        code = String(JSON.parse(body).code)
      } catch {
        return reply(400)
      }
      const entry = pending.get(code)
      if (!entry || entry.ip !== ip || !('encrypted' in req.socket)) return reply(404)
      pending.delete(code)
      reply(200, entry.body)
    })
  }
}

// Lets `pnpm dev` answer http and https on the same port, so the "Open the secure (https)
// address" link on an http page works. A TLS connection always starts with byte 0x16.
function httpsOnSamePort(): Plugin {
  return {
    name: 'https-on-same-port',
    apply: (_config, env) => env.command === 'serve' && env.mode === 'development',
    configureServer(server) {
      const http = server.httpServer
      if (!http || !hasCertificate()) return
      server.middlewares.use('/__https-handoff', httpsHandoff())

      const secure = createSecureServer(httpsOptions(), (req, res) => http.emit('request', req, res))
      secure.on('upgrade', (...args) => http.emit('upgrade', ...args)) // hot reload socket

      const plain = http.listeners('connection') as Array<(socket: Socket) => void>
      const sockets = new Set<Socket>()
      http.removeAllListeners('connection')
      http.on('connection', (socket: Socket) => {
        sockets.add(socket)
        socket.once('close', () => sockets.delete(socket))
        socket.once('error', () => socket.destroy())
        socket.once('data', (first: Buffer) => {
          socket.pause()
          socket.unshift(first)
          if (first[0] === 0x16) {
            secure.emit('connection', socket)
          } else {
            plain.forEach((listener) => listener.call(http, socket))
          }
          process.nextTick(() => socket.resume())
        })
      })

      // Drop every open connection on close, including ones that have not sent anything yet
      // (browsers open such spares); otherwise a server restart waits for them forever.
      const close = http.close.bind(http)
      http.close = ((callback?: (err?: Error) => void) => {
        sockets.forEach((socket) => socket.destroy())
        return close(callback)
      }) as typeof http.close
    },
  }
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), httpsOnSamePort()],
  optimizeDeps: {
    include: [
      '@mui/x-date-pickers',
      '@mui/x-date-pickers/AdapterDayjs',
      'dayjs',
    ],
  },
  server: {
    // Listen on all interfaces so Vite also prints (and serves) the LAN "Network" URL.
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    https: mode === 'https' ? httpsOptions() : undefined,
    // The backend only allows the localhost origin (CORS). Pages opened from the LAN IP call
    // /dev-proxy/* instead, and the dev server forwards those requests to the backend.
    proxy: {
      '/dev-proxy/': {
        target: new URL(apiUrl).origin,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/dev-proxy/, ''),
        configure: (proxy) => {
          proxy.on('proxyReq', (req) => req.setHeader('origin', 'http://localhost:5173'))
        },
      },
    },
    watch: {
      usePolling: true,
      interval: 100,
    },
    hmr: {
      overlay: true,
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['tests/unit/**/*.{test,spec}.{ts,tsx}'],
    exclude: ['node_modules/**', 'dist/**', 'e2e/**'],
    globals: false,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      reportsDirectory: './coverage',
      exclude: [
        'dist/**',
        'e2e/**',
        'tests/**',
        'src/test/**',
        '**/*.config.*',
        '**/*.d.ts',
      ],
    },
  },
}))
