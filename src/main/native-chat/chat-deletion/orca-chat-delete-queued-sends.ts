import type { StructuredAgentSessionHost } from '../agent-session-wire/host/structured-agent-session-host'
import { holdClosedStructuredAgentSessionSends } from '../agent-session-wire/delivery/structured-agent-session-queued-pause'
import { withdrawUnsettledQueuedMessages } from '../agent-session-wire/delivery/structured-agent-session-queued-stop'

/** Withdraw queued follow-ups before stopping the provider can dispatch them. */
export async function dropQueuedFollowUpsForDelete(
  host: StructuredAgentSessionHost,
  sessionId: string
): Promise<void> {
  await withdrawUnsettledQueuedMessages(host, sessionId, {
    before: (journal) =>
      holdClosedStructuredAgentSessionSends(host.deps, sessionId, journal, { mark: 'always' })
  })
}
