import { test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { forwardRequest } from '../../packages/cli/clients/local-http-client.ts'
import { parseDestination, buildLocalPath } from '../../packages/cli/domain/destination.ts'
test('path stays under base', () => {
  const base = parseDestination('http://localhost:80/webhooks')
  assert.throws(() => parseDestination('http://example.com'))
  for (const pathSuffix of [
    '//evil',
    '/../x',
    '/%252e%252e/y',
    '/a%2fb',
    'https://evil',
    '/a\\b',
  ])
    assert.throws(() => buildLocalPath(base, { pathSuffix, queryString: '' }))
  assert.equal(
    buildLocalPath(base, { pathSuffix: '/pay', queryString: 'a=1&a=2' }),
    '/webhooks/pay?a=1&a=2',
  )
})
test('local raw delivery and no redirect', async (t) => {
  const server = http.createServer(async (req, res) => {
    let data = []
    for await (const d of req) data.push(d)
    assert.deepEqual(Buffer.concat(data), Buffer.from([0, 255]))
    assert.equal(req.url, '/base/pay?a=1&a=2')
    assert.equal(req.headers.sig, 'ok')
    res.writeHead(302, { location: 'https://example.com' })
    res.end(Buffer.alloc(5000))
  })
  try {
    await new Promise((resolve, reject) =>
      server.once('error', reject).listen(0, '127.0.0.1', resolve),
    )
  } catch (error) {
    if (error.code !== 'EPERM' || process.env.CI) throw error
    t.diagnostic('Port blocked. Using a pair of streams for the Node HTTP client and server.')
    const { duplexPair } = await import('node:stream')
    const [client, peer] = duplexPair()
    t.mock.method(http.Agent.prototype, 'createConnection', () => client)
    server.emit('connection', peer)
  }
  t.after(() => server.close())
  const result = await forwardRequest(
    parseDestination('http://127.0.0.1:' + (server.address()?.port || 8080) + '/base'),
    {
      method: 'PATCH',
      headers: [
        ['sig', 'ok'],
        ['Host', 'evil'],
      ],
      bodyBase64: 'AP8=',
      pathSuffix: '/pay',
      queryString: 'a=1&a=2',
    },
  )
  assert.equal(result.status, 302)
  assert(result.truncated)
})
