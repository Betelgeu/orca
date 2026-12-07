import { useContext, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { ConfirmationDialogContext } from '@/components/dismiss/confirmation/confirmation-dialog-context'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store'
import { selectFrontTab } from '@/store/slices/tabs/active-tab-selection'
import { botTarget, callBotRpc } from '@/lib/bot-hosts'
import { isSharedBotHost } from '@/runtime/hosts/shared-bot-hosts/shared-bot-host-catalog'
import type { Bot } from '../../../../shared/bot-types'
import { isClearableBotChat, isUnpinnedBotChat } from '../../../../shared/bots/bot-chat-management'
import type { BotChatTree } from './use-bot-chat-tree'
import { openWorkspaceChatRow } from './bot-session-open'
import { captureBotReadAuthority } from './bot-read-authority'

export function BotClearUnpinnedButton({
  bot,
  tree,
  offline,
  workspaceId
}: {
  bot: Bot
  tree: BotChatTree
  offline: boolean
  workspaceId?: string
}): React.JSX.Element | null {
  const t = useTranslate()
  const confirm = useContext(ConfirmationDialogContext)
  const [busy, setBusy] = useState(false)
  if (!confirm || isSharedBotHost(bot.hostId)) {
    return null
  }
  const candidates = tree.chats.filter(isClearableBotChat)
  const running = tree.chats.filter(isUnpinnedBotChat).length - candidates.length
  const disabled =
    busy ||
    offline ||
    tree.state !== 'ready' ||
    tree.refreshFailed ||
    tree.changeUnread ||
    candidates.length === 0
  const title = t('bots.chats.clearUnpinned', 'Clear unpinned chats')
  const clear = async (): Promise<void> => {
    try {
      const authority = captureBotReadAuthority(botTarget(bot))
      if (authority.kind === 'environment-unavailable') {
        toast.error(t('bots.chats.clearFailed', 'Could not clear chats'))
        return
      }
      if (
        !(await confirm({
          title,
          description: t(
            'bots.chats.clearDescription',
            'Delete {{count}} unpinned chats? Home Chat and pinned chats will be kept. Chats that become active will also be skipped. This cannot be undone.',
            { count: candidates.length }
          ),
          details:
            running > 0 ? (
              <p className="text-sm text-muted-foreground">
                {t('bots.chats.clearRunning', '{{count}} active chats will be skipped.', {
                  count: running
                })}
              </p>
            ) : null,
          confirmLabel: t('bots.chats.clearAction', 'Clear chats'),
          confirmVariant: 'destructive',
          initialFocus: 'cancel'
        }))
      ) {
        return
      }
      const before = useAppStore.getState()
      const activeId = selectFrontTab(before)?.entityId
      const result = await callBotRpc<{ deleted: string[]; skipped: number }>(
        bot,
        'bots.chats.clearUnpinned',
        {
          botId: bot.id,
          chatIds: candidates.map((chat) => chat.chatId)
        },
        authority.kind === 'environment'
          ? { expectedEnvironmentPairingRevision: authority.pairingRevision }
          : undefined
      )
      tree.retry()
      const deleted = new Set(result.deleted)
      const after = useAppStore.getState()
      if (
        activeId &&
        before.activeWorktreeId === after.activeWorktreeId &&
        candidates.some(
          (chat) =>
            deleted.has(chat.chatId) &&
            (chat.chatId === activeId || chat.liveSessionId === activeId)
        )
      ) {
        const home = tree.chats.find((chat) => chat.origin === 'home' && !chat.closed)
        if (home) {
          openWorkspaceChatRow(bot, home, workspaceId)
        }
      }
      toast.success(
        t('bots.chats.clearResult', 'Deleted {{count}} chats; skipped {{skipped}}.', {
          count: deleted.size,
          skipped: result.skipped
        })
      )
    } catch {
      toast.error(t('bots.chats.clearFailed', 'Could not clear chats'))
      tree.retry()
    }
  }
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex shrink-0">
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={title}
            disabled={disabled}
            onClick={() => {
              setBusy(true)
              void clear().finally(() => setBusy(false))
            }}
          >
            <Trash2 />
          </Button>
        </span>
      </TooltipTrigger>
      <TooltipContent>
        {candidates.length === 0
          ? t('bots.chats.clearNone', 'No unpinned idle chats to clear')
          : title}
      </TooltipContent>
    </Tooltip>
  )
}
