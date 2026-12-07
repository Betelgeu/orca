import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store'
import { useBotForWorkspace } from '@/components/bots/bot-workspace'
import { isBotHomeTab } from '../../../../../../shared/bots/bot-home-tab'
import { useStructuredChatTabNames } from '@/runtime/native-chat/naming/structured-chat-name-observation'
import { chatPaneKey } from '../../../../../../shared/agent-session/view/structured-agent-session-projection'
import { groupForkChats } from '../../../../../../shared/native-chat/fork-chat-groups'
import { ForkChatGroup } from '@/components/native-chat/messages/actions/ForkChatGroup'
import type { BranchContext } from './worktree-agent-branch-context'

export function WorktreeForkGroups({
  keys,
  context,
  row
}: {
  keys: readonly string[]
  context: BranchContext
  row: (key: string) => ReactNode
}) {
  const t = useTranslate()
  const bot = useBotForWorkspace(context.worktreeId)
  const names = useStructuredChatTabNames()
  const byPane = new Map(
    [...names]
      .filter(([tab]) => tab.worktreeId === context.worktreeId)
      .map(([tab, name]) => [chatPaneKey(tab.entityId), { tab, name }])
  )
  const groups = groupForkChats(
    keys.map((id) => {
      const parent = byPane.get(id)?.name.forkSourceId
      return { id, parent: parent ? chatPaneKey(parent) : null }
    })
  )
  return (
    <>
      {groups.map((group) => {
        const source = byPane.get(group.rootId) ?? byPane.get(group.members[0]!.id)
        if (group.members.length > 1 && source) {
          const rows = group.members.map(({ id }) => {
            const tab = byPane.get(id)?.tab
            return context.focusedPaneKey === id && tab && !isBotHomeTab(tab, bot) ? (
              <div key={id} className="flex min-w-0 items-start rounded-md bg-sidebar-accent">
                <div className="min-w-0 flex-1">{row(id)}</div>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label={t('components.native-chat.forkGroup.closeChat', 'Close chat')}
                  onClick={() => useAppStore.getState().closeUnifiedTab(tab.id)}
                >
                  <X className="size-3.5" />
                </Button>
              </div>
            ) : (
              row(id)
            )
          })
          return (
            <ForkChatGroup
              key={group.rootId}
              groupKey={JSON.stringify([source.name.owner, context.worktreeId, group.rootId])}
              root={rows[0]}
              compact
            >
              {rows.slice(1)}
            </ForkChatGroup>
          )
        }
        return group.members.map(({ id }) => row(id))
      })}
    </>
  )
}
