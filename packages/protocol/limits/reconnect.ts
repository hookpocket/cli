import { transport } from './transport.ts'

export function reconnectDelay(retries: number) {
  const delay = Math.min(transport.maxReconnectMs, 1000 * 2 ** Math.min(retries, 8))
  return Math.round(delay * (0.75 + 0.25 * Math.random()))
}
