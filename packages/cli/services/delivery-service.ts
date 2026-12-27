import { transport } from '../../protocol/limits/transport.ts'
import type WebSocket from 'ws'
import { frame, job, reply } from '../../protocol/messages/delivery.ts'
import { forwardRequest } from '../clients/local-http-client.ts'

export function deliveryHandler(base: URL, inbox: string) {
  let active = 0
  return function listen(socket: WebSocket) {
    socket.on('message', async (data, binary) => {
      try {
        if (binary || socket.bufferedAmount > frame) throw Error()
        const delivery = job.parse(JSON.parse(data.toString()))
        if (delivery.inboxId !== inbox) throw Error()
        const ids = {
          version: 1,
          deliveryId: delivery.deliveryId,
          requestId: delivery.requestId,
        }

        function report(message: object) {
          if (socket.readyState === 1 && socket.bufferedAmount < frame)
            socket.send(JSON.stringify(reply.parse({ ...ids, ...message })))
          else socket.terminate()
        }
        if (active >= transport.pendingDeliveries)
          return report({ type: 'delivery_result', duration: 0, error: 'busy' })
        report({ type: 'delivery_received' })
        const start = Date.now()
        active++
        try {
          const result = await forwardRequest(base, delivery)
          report({ type: 'delivery_result', duration: Date.now() - start, ...result })
          if (result.error === 'local error')
            console.error(
              'Cannot reach the local app. Check the --to address and start your server.',
            )
          else if (result.error === 'timeout') console.error('The local app timed out.')
          else console.log(delivery.method, result.status || result.error)
        } finally {
          active--
        }
      } catch {
        socket.close(1008, 'Invalid delivery')
      }
    })
  }
}
