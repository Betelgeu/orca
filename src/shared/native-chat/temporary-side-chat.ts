import { isOrcaSessionId } from '../agent-session/identity/orca-session-address'

const SIDE_CHAT_PREFIX = 'side-chat-'

/** A reserved session namespace, so an orphaned temporary chat never becomes an ordinary chat. */
export function temporarySideChatSessionId(uuid: string): string {
  return SIDE_CHAT_PREFIX + uuid
}

export function isTemporarySideChatSessionId(sessionId: string): boolean {
  return sessionId.startsWith(SIDE_CHAT_PREFIX)
}
export function isListedOrcaSessionId(sessionId: string): boolean {
  return isOrcaSessionId(sessionId) && !isTemporarySideChatSessionId(sessionId)
}
