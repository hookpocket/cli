import { reconnectDelay } from '../../protocol/limits/reconnect.ts'
import { transport, day } from '../../protocol/limits/transport.ts'
import WebSocket from 'ws'
import { frame } from '../../protocol/messages/delivery.ts'
import { deliveryHandler } from '../services/delivery-service.ts'

export function connectionError(status: number) {
  if (status === 409)
    return 'This inbox already has an active CLI connection. Press Ctrl+C in the other terminal before connecting again.'
  if (status === 403)
    return 'Check your plan, active inbox and account connection limit. Disconnect another CLI if needed.'
  if (status === 401) return 'Your token is invalid or expired. Run hookpocket login again.'
  if (status === 404) return 'Inbox not found. Run hookpocket inboxes to check the ID.'
  if (status === 426) return 'Upgrade the CLI.'
  return 'Check your token and inbox ID.'
}

export function connectInbox(api: URL, token: string, inbox: string, base: URL) {
  const headers = { Authorization: 'Bearer ' + token }
  const listen = deliveryHandler(base, inbox)
  const url = new URL('/connect', api)
  url.protocol = api.protocol === 'https:' ? 'wss:' : 'ws:'
  url.search = new URLSearchParams({ box: inbox, version: '1' }).toString()
  let tries = 0,
    stop = false,
    connection: WebSocket,
    timer: NodeJS.Timeout
  function connect() {
    connection = new WebSocket(url, {
      headers,
      maxPayload: frame,
      perMessageDeflate: false,
      handshakeTimeout: 15000,
    })
    const started = Date.now()
    const socket = connection
    let retryAfterMs = 0
    let alive = true
    let heartbeat: NodeJS.Timeout
    socket.on('pong', () => {
      alive = true
    })
    socket.on('open', () => {
      heartbeat = setInterval(() => {
        if (!alive) return socket.terminate()
        alive = false
        if (socket.readyState === WebSocket.OPEN) socket.ping()
      }, transport.cliPingMs)
      console.log('Connected to inbox ' + inbox + '. Waiting for webhooks.')
    })
    socket.on('unexpected-response', (_, response) => {
      if (response.statusCode === 429) {
        const seconds = Number(response.headers['retry-after'])
        if (Number.isFinite(seconds)) retryAfterMs = Math.min(day, seconds * 1000)
      }
      if ([400, 401, 403, 404, 409, 426].includes(response.statusCode!)) {
        console.error(connectionError(response.statusCode!))
        stop = true
        process.exitCode = 1
      }
      response.destroy()
      socket.terminate()
    })
    socket.on('error', () => socket.terminate())
    socket.on('close', (code) => {
      clearInterval(heartbeat)
      if (stop) return
      if (code === 4001 || code === 4003) {
        console.error('Access ended. Check your token.')
        process.exitCode = 1
        return
      }
      if (Date.now() - started > transport.stableConnectionMs) tries = 0
      const delay = Math.max(retryAfterMs, reconnectDelay(tries++))
      console.error(
        'HookPocket connection lost or unreachable. Retrying in ' +
          Math.ceil(delay / 1000) +
          's.',
      )
      timer = setTimeout(connect, delay)
    })
    listen(socket)
  }
  for (const signal of ['SIGINT', 'SIGTERM'] as const)
    process.on(signal, () => {
      stop = true
      clearTimeout(timer)
      connection.terminate()
    })
  connect()
}
