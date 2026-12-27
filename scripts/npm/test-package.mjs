import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { WebSocketServer } from 'ws'
import assert from 'node:assert/strict'
import { sandbox } from './verify-install.mjs'

export async function testPackage(binary, directory) {
  const token = randomUUID()
  const inboxId = randomUUID()
  const body = Buffer.from([0, 255, 8])
  const api = createServer((request, response) => {
    if (request.headers.authorization !== 'Bearer ' + token) {
      response.writeHead(401).end()
      return
    }
    assert.equal(request.url, '/api/inboxes')
    response.end(JSON.stringify([{ id: inboxId, name: 'Example' }]))
  })
  const local = createServer(async (request, response) => {
    const chunks = []
    for await (const chunk of request) chunks.push(chunk)
    assert.deepEqual(Buffer.concat(chunks), body)
    assert.equal(request.url, '/base/payment?a=1&a=2')
    response.writeHead(201).end('saved')
  })
  const sockets = new WebSocketServer({ server: api })
  const signal = AbortSignal.timeout(45000)
  const options = { ...sandbox(directory), signal }
  let client
  let errors = ''
  async function run(args, code, expected, input) {
    const child = spawn(process.execPath, [binary, ...args], options)
    const finished = once(child, 'close')
    let output = ''
    for (const stream of [child.stdout, child.stderr])
      stream.on('data', (chunk) => {
        output += chunk
      })
    child.stdin.end(input)
    assert.equal((await finished)[0], code)
    assert(!output.includes(token))
    assert.match(output, expected)
  }
  async function deliver(socket) {
    const reply = new Promise((resolve, reject) => {
      function receive(message) {
        const report = JSON.parse(message)
        if (report.type === 'delivery_result') {
          socket.off('message', receive)
          resolve(report)
        }
      }
      signal.addEventListener('abort', () => reject(Error('Missing delivery result')), {
        once: true,
      })
      socket.on('message', receive)
    })
    const received = once(socket, 'message', { signal })
    socket.send(
      JSON.stringify({
        version: 1,
        type: 'deliver',
        deliveryId: randomUUID(),
        requestId: randomUUID(),
        inboxId,
        method: 'POST',
        pathSuffix: '/payment',
        queryString: 'a=1&a=2',
        headers: [],
        bodyBase64: body.toString('base64'),
      }),
    )
    const [receipt] = await received
    assert.equal(JSON.parse(receipt).type, 'delivery_received')
    return reply
  }
  try {
    for (const server of [api, local]) {
      server.listen(0, '127.0.0.1')
      await once(server, 'listening', { signal })
    }
    options.env.HOOKPOCKET_API = 'http://127.0.0.1:' + api.address().port
    await run(['login', '--token-stdin'], 1, /revoked/, 'invalid')
    await run(['login', '--token-stdin'], 0, /Signed in/, token)
    await run(['inboxes'], 0, new RegExp(inboxId))
    const first = once(sockets, 'connection', { signal })
    client = spawn(
      process.execPath,
      [
        binary,
        'connect',
        '--inbox',
        inboxId,
        '--to',
        'http://127.0.0.1:' + local.address().port + '/base',
      ],
      options,
    )
    const closed = once(client, 'close')
    client.stderr.on('data', (chunk) => {
      errors += chunk
    })
    const [initial] = await first
    const reconnect = once(sockets, 'connection', { signal })
    initial.close(1012, 'Restart')
    const [socket, request] = await reconnect
    assert(request.headers.authorization === 'Bearer ' + token)
    assert.equal(
      new URL(request.url, options.env.HOOKPOCKET_API).searchParams.get('box'),
      inboxId,
    )
    const report = await deliver(socket)
    assert.equal(report.status, 201)
    assert.equal(Buffer.from(report.response, 'base64').toString(), 'saved')
    await new Promise((resolve) => local.close(resolve))
    assert.equal((await deliver(socket)).error, 'local error')
    socket.close(4001, 'Revoked')
    assert.equal((await closed)[0], 1)
    assert(!errors.includes(token))
    assert.match(errors, /Cannot reach the local app/)
    assert.match(errors, /Access ended/)
    await new Promise((resolve) => api.close(resolve))
    await run(['inboxes'], 1, /Cannot reach HookPocket/)
    await run(['logout'], 0, /removed/)
    await run(['inboxes'], 1, /No saved token/)
    console.log(
      'Archive passed loopback HTTP and WebSocket tests, including reconnect and revocation.',
    )
  } finally {
    client?.kill()
    for (const socket of sockets.clients) socket.terminate()
    sockets.close()
    api.close()
    local.close()
  }
}
