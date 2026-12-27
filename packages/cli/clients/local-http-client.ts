import { transport } from '../../protocol/limits/transport.ts'
import { buildLocalPath } from '../domain/destination.ts'
import http from 'node:http'
import https from 'node:https'
import type { Job } from '../../protocol/messages/delivery.ts'

export function forwardRequest(base: URL, delivery: Job): Promise<Record<string, unknown>> {
  let path: string
  try {
    path = buildLocalPath(base, delivery)
  } catch {
    return Promise.resolve({ error: 'unsafe path' })
  }
  const body = Buffer.from(delivery.bodyBase64, 'base64'),
    headers: Record<string, string[] | string> = Object.create(null)
  const skip = new Set([
    'host',
    'content-length',
    'connection',
    'proxy-connection',
    'keep-alive',
    'proxy-authenticate',
    'proxy-authorization',
    'te',
    'trailer',
    'transfer-encoding',
    'upgrade',
    'expect',
    'forwarded',
    'x-forwarded-host',
    'x-original-url',
    'x-rewrite-url',
  ])
  for (const [headerName, value] of delivery.headers)
    if (headerName.toLowerCase() === 'connection')
      for (const key of value.toLowerCase().split(',')) skip.add(key.trim())
  for (const [key, value] of delivery.headers) {
    const headerName = key.toLowerCase()
    if (!skip.has(headerName)) ((headers[headerName] ??= []) as string[]).push(value)
  }
  headers['content-length'] = String(body.length)
  return new Promise<Record<string, unknown>>((resolve) => {
    const req = (base.protocol === 'https:' ? https : http).request(
      {
        hostname:
          base.hostname === 'localhost' ? '127.0.0.1' : base.hostname.replace(/[\[\]]/g, ''),
        port: base.port,
        method: delivery.method,
        path,
        headers,
        agent: false,
      },
      (res) => {
        let data = Buffer.alloc(0)

        const finish = (truncated: boolean) => {
          clearTimeout(timer)
          resolve({ status: res.statusCode, response: data.toString('base64'), truncated })
        }
        res.on('data', (chunk: Buffer) => {
          const left = transport.maxResponseBytes - data.length
          data = Buffer.concat([data, chunk.subarray(0, left)])
          if (chunk.length > left) {
            finish(true)
            res.destroy()
          }
        })
        res.on('end', () => finish(false))
        res.on('error', handleFailure)
      },
    )
    const timer = setTimeout(() => {
      resolve({ error: 'timeout' })
      req.destroy()
    }, transport.localTimeoutMs)

    function handleFailure() {
      clearTimeout(timer)
      resolve({ error: 'local error' })
      req.destroy()
    }
    req.on('error', handleFailure)
    req.on('upgrade', (_, socket) => {
      socket.destroy()
      handleFailure()
    })
    req.end(body)
  }).catch(() => ({ error: 'local error' }))
}
