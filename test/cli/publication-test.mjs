import { test } from 'node:test'
import assert from 'node:assert/strict'
import { waitForPublication } from '../../scripts/npm/wait-for-publication.mjs'

const target = { name: 'hookpocket', version: '0.1.1', tag: 'latest' }

function registryResponse(integrity, latest = target.version) {
  return Response.json({
    name: target.name,
    versions: integrity ? { [target.version]: { dist: { integrity } } } : {},
    'dist-tags': { latest },
  })
}

test('verification tolerates delayed version and tag updates', async () => {
  let elapsed = 0
  const request = async () => {
    if (elapsed < 90000) return registryResponse()
    return registryResponse('digest', elapsed < 120000 ? '0.1.0' : target.version)
  }
  await waitForPublication(target, 'digest', request, async (delay) => {
    elapsed += delay
  })
  assert.equal(elapsed, 120000)
})

test('a different archive fails immediately', async () => {
  await assert.rejects(
    waitForPublication(target, 'digest', async () => registryResponse('other'), assert.fail),
    /checksum mismatch/,
  )
})

test('verification stops after five minutes of scheduled waits', async () => {
  let elapsed = 0
  await assert.rejects(
    waitForPublication(
      target,
      'digest',
      async () => registryResponse(),
      async (delay) => {
        elapsed += delay
      },
    ),
    /not returned a checksum/,
  )
  assert.equal(elapsed, 300000)
})
