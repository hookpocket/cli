import { test } from 'node:test'
import assert from 'node:assert/strict'
import { apiAddress } from '../../packages/cli/clients/account-client.ts'

test('the hosted API is the default and the terminal override takes precedence', (context) => {
  const previous = process.env.HOOKPOCKET_API
  context.after(() => {
    if (previous === undefined) delete process.env.HOOKPOCKET_API
    else process.env.HOOKPOCKET_API = previous
  })

  delete process.env.HOOKPOCKET_API
  assert.equal(apiAddress().origin, 'https://hookpocket.com')
  process.env.HOOKPOCKET_API = 'http://localhost:8787'
  assert.equal(apiAddress().origin, 'http://localhost:8787')
  process.env.HOOKPOCKET_API = 'https://other.test'
  assert.equal(apiAddress().origin, 'https://other.test')
  process.env.HOOKPOCKET_API = 'http://other.test'
  assert.throws(() => apiAddress())
  process.env.HOOKPOCKET_API = ''
  assert.equal(apiAddress().origin, 'https://hookpocket.com')
})
