import { test } from 'node:test'
import assert from 'node:assert/strict'
import { reply } from '../../packages/protocol/messages/delivery.ts'
test('bounded results and protocol version', () => {
  let m = {
    version: 1,
    type: 'delivery_result',
    deliveryId: crypto.randomUUID(),
    requestId: crypto.randomUUID(),
    duration: 1,
    status: 201,
    truncated: false,
    response: Buffer.alloc(4096).toString('base64'),
  }
  reply.parse(m)
  for (let change of [
    { version: 2 },
    { response: Buffer.alloc(4097).toString('base64') },
    { url: 'x' },
  ])
    assert(!reply.safeParse({ ...m, ...change }).success)
})
