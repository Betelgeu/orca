import { forkAntigravityConversationStore } from '../../antigravity/antigravity-conversation-fork'
import {
  agentSessionAccountHomesEqual,
  type AgentSessionAccountHome
} from '../../../shared/agent-session/lifecycle/accounts/agent-session-account-home'
import { acpBeforeResumeReplacementReason } from '../launch/acp-conversation-backend-contract'
import type { AcpStructuredLaunch } from '../launch/acp-structured-launch-resolution'

export class AcpCopyAccountMismatchError extends Error {
  constructor() {
    super('Select the account this chat uses before opening its copy in a CLI.')
  }
}

type LegacyForkInput = {
  providerSessionId: string
  accountHome: AgentSessionAccountHome
  title?: string
}

export function assertLegacyAgyForkSource(
  launch: AcpStructuredLaunch,
  input: LegacyForkInput
): void {
  const resume = launch.resume
  const replacement = acpBeforeResumeReplacementReason(
    launch.spec.conversationBackend,
    launch,
    resume
  )
  if (!resume || resume.sessionId !== input.providerSessionId || resume.poisoned || replacement) {
    throw new Error(replacement ?? 'The source conversation cannot be safely resumed.')
  }
  if (
    !launch.accountHome ||
    !agentSessionAccountHomesEqual(input.accountHome, launch.accountHome)
  ) {
    throw new AcpCopyAccountMismatchError()
  }
}

export async function forkStagedAgyConversation(
  slotDir: string,
  input: LegacyForkInput,
  signal: AbortSignal
): Promise<string> {
  signal.throwIfAborted()
  const forked = await forkAntigravityConversationStore({
    conversationStore: slotDir,
    sourceSessionId: input.providerSessionId,
    title: input.title
  })
  signal.throwIfAborted()
  return forked.sessionId
}
