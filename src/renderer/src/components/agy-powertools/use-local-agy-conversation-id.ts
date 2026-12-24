import { useAgentStatus } from '@/runtime/agent-status/use-agent-status'
import { useWorkspaceOwnedByLocalDesktop } from '@/lib/workspace/ownership/use-workspace-owned-by-local-desktop'
import { isWebClientLocation } from '@/app-shell/platform/web-client-location'
import { structuredAgentSessionIdOfDraftScope } from '../native-chat/drafts/native-chat-draft-scope'
import { chatPaneKey } from '../../../../shared/agent-session/view/chat-pane-address'

export function useLocalAgyConversationId(scopeKey: string | undefined): string | undefined {
  const session = scopeKey ? structuredAgentSessionIdOfDraftScope(scopeKey) : null
  const status = useAgentStatus(session ? chatPaneKey(session) : scopeKey)
  const eligible =
    !status?.connectionId && !isWebClientLocation() && status?.agentType === 'antigravity'
  const local = useWorkspaceOwnedByLocalDesktop(eligible ? status.worktreeId : null)
  return local && eligible ? status.providerSession?.id : undefined
}
