import type { StructuredAgentSessionHost } from '../agent-session-wire/host/structured-agent-session-host'
import { holdClosedStructuredAgentSessionSends } from '../agent-session-wire/delivery/structured-agent-session-queued-pause'
import { unsettledQueuedMessages } from '../agent-session-wire/delivery/structured-agent-session-queued-stop'

/** Purges queued follow-ups before stopping the provider so stopping a turn cannot dispatch them. */
export function dropQueuedFollowUpsForDelete(
  host: StructuredAgentSessionHost,
  sessionId: string
): Promise<void> {
  return host.serialize(sessionId, async () => {
    if (!host.hasSession(sessionId)) {
      return
    }
    const { journal } = await host.conversation(sessionId)
    await holdClosedStructuredAgentSessionSends(host.deps, sessionId, journal, { mark: 'always' })
    const queued = await unsettledQueuedMessages(journal)
    if (queued.length > 0) {
      await journal.queuedMessages.withdraw(
        queued.map((row) => row.messageId),
        undefined,
        true
      )
    }
  })
}
