import type { AgyConversationDbReadResult } from './readers/agy-conversation-db'

export function parseAgyConversationDbResult(value: unknown): AgyConversationDbReadResult | null {
  if (
    value !== null &&
    typeof value === 'object' &&
    'conversationId' in value &&
    'requests' in value &&
    Array.isArray(value.requests)
  ) {
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: structured-clone reply validated from our own worker reader.
    return value as AgyConversationDbReadResult
  }
  return null
}

export function agyConversationDbReadFailure(): AgyConversationDbReadResult | null {
  return null
}

export function parseAgyForkRewriteResult(value: unknown): boolean {
  return value === true
}

export function agyForkRewriteFailure(): boolean {
  return false
}
