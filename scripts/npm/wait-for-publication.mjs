import { setTimeout as sleep } from 'node:timers/promises'
import { PendingPublication, verifyRegistry } from './release-policy.mjs'

const retryDelays = [10, 20, 30, 30, 30, 30, 30, 30, 30, 30, 30]

export async function waitForPublication(target, integrity, request = fetch, pause = sleep) {
  for (const delay of retryDelays) {
    try {
      return await verifyRegistry(target, 'finish', integrity, request)
    } catch (error) {
      if (
        !(error instanceof PendingPublication) &&
        error.name !== 'TimeoutError' &&
        !error.cause?.code
      )
        throw error
      console.log(error.message + '. Checking again in ' + delay + ' seconds.')
      await pause(delay * 1000)
    }
  }
  await verifyRegistry(target, 'finish', integrity, request)
}
