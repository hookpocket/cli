import { CliError } from '../domain/cli-error.ts'

const defaultApiOrigin = 'https://hookpocket.com'

export function apiAddress() {
  const origin = process.env.HOOKPOCKET_API || defaultApiOrigin
  const api = URL.parse(origin)
  if (
    !api ||
    api.username ||
    api.password ||
    api.pathname !== '/' ||
    api.search ||
    api.hash ||
    (api.protocol !== 'https:' &&
      !(
        api.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(api.hostname)
      ))
  )
    throw new CliError(
      'Invalid HOOKPOCKET_API. Use an HTTPS origin or a local HTTP origin.',
      2,
    )
  return api
}

export async function listInboxes(api: URL, token: string) {
  const response = await fetch(new URL('/api/inboxes', api), {
    headers: { Authorization: 'Bearer ' + token },
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
  }).catch(() => {
    throw new CliError('Cannot reach HookPocket. Check your connection and HOOKPOCKET_API.')
  })
  if ([401, 403].includes(response.status))
    throw new CliError(
      'Invalid, expired or revoked token. Run hookpocket login with a fresh CLI token.',
    )
  if (response.status === 429)
    throw new CliError('HookPocket rate limit reached. Try again later.')
  if (!response.ok)
    throw new CliError(
      'Cannot list inboxes. HookPocket returned HTTP ' + response.status + '.',
    )
  const inboxes = await response.json().catch(() => null)
  if (!Array.isArray(inboxes))
    throw new CliError('Unexpected inbox response. Check HOOKPOCKET_API.')
  return inboxes
}
