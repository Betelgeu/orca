import { useAgentStatus } from '@/runtime/agent-status/use-agent-status'
import { useAppStore } from '@/store'
import { resolveOwner } from '@/lib/workspace/ownership/resolve-owner'
import { isWebClientLocation } from '@/app-shell/platform/web-client-location'
import { structuredAgentSessionIdOfDraftScope } from '../native-chat/drafts/native-chat-draft-scope'
import { chatPaneKey } from '../../../../shared/agent-session/view/chat-pane-address'

export function useLocalAgyConversationId(scopeKey: string | undefined): string | undefined {
  const session = scopeKey ? structuredAgentSessionIdOfDraftScope(scopeKey) : null
  const status = useAgentStatus(session ? chatPaneKey(session) : scopeKey)
  const local = useAppStore((state) => {
    if (!status?.worktreeId || status.connectionId) {
      return false
    }
    const match = resolveOwner(state, { workspaceId: status.worktreeId })
    return (
      match.kind === 'resolved' &&
      match.owner.endpoint.kind === 'self' &&
      match.owner.at === 'local'
    )
  })
  return local && !isWebClientLocation() && status?.agentType === 'antigravity'
    ? status.providerSession?.id
    : undefined
}
