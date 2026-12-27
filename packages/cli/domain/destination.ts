import type { Job } from '../../protocol/messages/delivery.ts'

export function parseDestination(value: string, allow = false) {
  const destinationUrl = new URL(value)
  if (
    !['http:', 'https:'].includes(destinationUrl.protocol) ||
    destinationUrl.username ||
    destinationUrl.password ||
    destinationUrl.search ||
    destinationUrl.hash ||
    (!allow && !['127.0.0.1', 'localhost', '[::1]'].includes(destinationUrl.hostname))
  )
    throw Error('Use a loopback HTTP URL without credentials, query or fragment')
  return destinationUrl
}

export function buildLocalPath(base: URL, delivery: Job) {
  let path = delivery.pathSuffix
  if (
    (path && !path.startsWith('/')) ||
    /[?#\s]/.test(path) ||
    /[#\s]/.test(delivery.queryString)
  )
    throw Error()
  for (let i = 0; i < 6; i++) {
    if (
      path.includes('\\') ||
      path.includes('//') ||
      /[\x00-\x1f;#?]/.test(path) ||
      path.split('/').some((value) => value === '.' || value === '..') ||
      /%2f|%5c/i.test(path)
    )
      throw Error()
    if (!path.includes('%'))
      return (
        (base.pathname.replace(/\/$/, '') + delivery.pathSuffix || '/') +
        (delivery.queryString ? '?' + delivery.queryString : '')
      )
    path = decodeURIComponent(path)
  }
  throw Error()
}
