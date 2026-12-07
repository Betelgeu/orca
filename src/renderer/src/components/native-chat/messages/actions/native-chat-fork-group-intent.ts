import { useEffect } from 'react'

const listeners = new Map<string, () => boolean>()
const pending = new Map<string, ReturnType<typeof setTimeout>>()

export function requestForkFromGroup(sessionId: string): void {
  if (listeners.get(sessionId)?.()) {
    return
  }
  clearTimeout(pending.get(sessionId))
  pending.set(
    sessionId,
    setTimeout(() => pending.delete(sessionId), 10_000)
  )
}

export function useForkGroupIntent(sessionId: string, forkLatest: () => boolean): void {
  useEffect(() => {
    listeners.set(sessionId, forkLatest)
    if (pending.has(sessionId) && forkLatest()) {
      clearTimeout(pending.get(sessionId))
      pending.delete(sessionId)
    }
    return () => {
      if (listeners.get(sessionId) === forkLatest) {
        listeners.delete(sessionId)
      }
    }
  }, [sessionId, forkLatest])
}
