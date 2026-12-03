/// <reference lib="webworker" />
/**
 * The Shadow Planner's worker: horizon and shadow mask off the main thread.
 * Each message carries an id; the answer echoes it. Big answers are transferred.
 */
import { createEngineCore, type EngineMessage } from '../utils/shadow/engineCore'

const core = createEngineCore()

self.onmessage = (event: MessageEvent<{ id: number; message: EngineMessage }>) => {
  const { id, message } = event.data
  try {
    const result = core.handle(message)
    const transfer = result instanceof Float32Array || result instanceof Uint8Array ? [result.buffer] : []
    ;(self as unknown as DedicatedWorkerGlobalScope).postMessage({ id, result }, transfer as Transferable[])
  } catch (error) {
    ;(self as unknown as DedicatedWorkerGlobalScope).postMessage({ id, error: String(error) })
  }
}
