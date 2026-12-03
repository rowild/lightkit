/// <reference lib="webworker" />
/**
 * The Shadow Planner's worker: horizon, shadow mask and terrain mesh off the main thread.
 * Each message carries an id; the answer echoes it. Big answers are transferred.
 */
import { createEngineCore, type EngineMessage } from '../utils/shadow/engineCore'

const core = createEngineCore()

self.onmessage = (event: MessageEvent<{ id: number; message: EngineMessage }>) => {
  const { id, message } = event.data
  try {
    const result = core.handle(message)
    const transfer = result instanceof Float32Array || result instanceof Uint8Array
      ? [result.buffer]
      : result && typeof result === 'object' && 'positions' in result
        ? [result.positions.buffer, result.uvs.buffer, result.indices.buffer]
        : []
    ;(self as unknown as DedicatedWorkerGlobalScope).postMessage({ id, result }, transfer as Transferable[])
  } catch (error) {
    ;(self as unknown as DedicatedWorkerGlobalScope).postMessage({ id, error: String(error) })
  }
}
