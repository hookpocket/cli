import { test } from 'node:test'
import assert from 'node:assert/strict'
import { connectionError } from '../../packages/cli/clients/websocket-client.ts'

test('an occupied inbox is distinct from an account limit or invalid login', () => {
  assert.match(connectionError(409), /active CLI connection.*Ctrl\+C/)
  assert.match(connectionError(403), /connection limit/)
  assert.match(connectionError(401), /login/)
  assert.match(connectionError(404), /inboxes/)
})
