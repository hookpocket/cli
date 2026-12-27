import assert from 'node:assert/strict'
import { duplexPair } from 'node:stream'
import http from 'node:http'
import net from 'node:net'
import { WebSocketServer } from 'ws'
import { randomUUID } from 'node:crypto'

const local = http.createServer(async (req, res) => {
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  assert.deepEqual(Buffer.concat(chunks), Buffer.from([0, 255]))
  assert.equal(req.url, '/base/payment?q=1&q=2')
  res.writeHead(201).end('ok')
})
const api = http.createServer()
const sockets = new WebSocketServer({
  server: api,
  verifyClient(_info, accept) {
    if (process.env.TEST_OCCUPIED === '1') accept(false, 409, 'Inbox occupied')
    else accept(true)
  },
})
let opened = 0
let offline = false
function pair(server) {
  const [client, peer] = duplexPair()
  server.emit('connection', peer)
  return client
}
net.connect = () => pair(api)
http.Agent.prototype.createConnection = () => {
  if (offline) throw Error('Local app stopped')
  return pair(local)
}
sockets.on('connection', (socket, request) => {
  assert(request.headers.authorization === 'Bearer ' + process.env.HOOKPOCKET_TOKEN)
  if (++opened === 1) return socket.close(1012)
  assert.equal(opened, 2)
  function deliver() {
    socket.send(
      JSON.stringify({
        version: 1,
        type: 'deliver',
        deliveryId: randomUUID(),
        requestId: randomUUID(),
        inboxId: process.env.TEST_INBOX,
        method: 'POST',
        pathSuffix: '/payment',
        queryString: 'q=1&q=2',
        headers: [],
        bodyBase64: 'AP8=',
      }),
    )
  }
  socket.on('message', (message) => {
    const result = JSON.parse(message)
    if (result.type !== 'delivery_result') return
    if (offline) {
      assert.equal(result.error, 'local error')
      console.log('Verified stream delivery and reconnect')
      socket.close(4001)
    } else {
      assert.equal(result.status, 201)
      assert.equal(result.response, 'b2s=')
      offline = true
      deliver()
    }
  })
  deliver()
})
