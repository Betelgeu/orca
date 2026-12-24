import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type {
  ArtifactCategory,
  HtmlSource,
  HtmlSourceKind
} from '../../../../../shared/html-library/html-library'
import { FileCode2, FileText, Image, Package } from 'lucide-react'
import type { Translate } from '@/i18n/use-translate'
import { normalizeWorkspaceSessionKeyToWorkspaceId } from '../../../../../shared/workspace/identity/workspace-scope'
import { activateAiVaultStructuredSession } from '@/lib/agent-session/open/activate-ai-vault-structured-session'
import {
  consumeBotLinkItem,
  targetDeliveryMessage,
  useBotLinkItemTarget
} from '@/lib/agent-session/open/bot-link-item-target'
import { useAppStore } from '@/store'
import { selectFrontTab } from '@/store/slices/tabs/active-tab-selection'
import { subscribeAppStoreKeys } from '@/store/use-app-store-keys'
import { botHostTarget } from '@/lib/bot-hosts'
import { LOCAL_EXECUTION_HOST_ID } from '../../../../../shared/execution-host/execution-host'
import { toast } from 'sonner'
import { deliveryAnchor } from './html-library-gallery'
export type { Scope } from './html-library-gallery'

export const selectClass =
  'h-7 min-w-0 max-w-full rounded-md border border-input bg-background px-1.5 text-xs'
export const HTML_LIBRARY_GALLERY_PATH = '/.orca-html-library/gallery'

let sourceRequest = 0

export function goToLibrarySourceChat(source: HtmlSource, reportError: () => void): void {
  if (!source.sessionId || !source.workspaceId || source.host !== LOCAL_EXECUTION_HOST_ID) {
    return
  }
  const request = ++sourceRequest
  const pending = useBotLinkItemTarget.getState().target
  if (pending?.delivery) {
    consumeBotLinkItem(pending)
  }
  const sessionId = source.sessionId
  const session = {
    structuredSession: {
      sessionId,
      workspaceId: normalizeWorkspaceSessionKeyToWorkspaceId(source.workspaceId)
    }
  }
  void activateAiVaultStructuredSession(session, undefined, botHostTarget(LOCAL_EXECUTION_HOST_ID))
    .then((opened) => {
      if (request !== sourceRequest || !opened) {
        return
      }
      if (deliveryAnchor(source) && source.messageId) {
        const target = targetDeliveryMessage(sessionId, source.messageId)
        const { activeWorkspaceKey, activeWorkspaceExecutionHostId, activeView } =
          useAppStore.getState()
        const tabId = selectFrontTab(useAppStore.getState())?.id
        const stop = subscribeAppStoreKeys(
          [
            'activeView',
            'activeWorkspaceKey',
            'activeWorktreeId',
            'activeGroupIdByWorktree',
            'groupsByWorktree',
            'unifiedTabsByWorktree',
            'activeWorkspaceExecutionHostId'
          ],
          () => {
            const state = useAppStore.getState()
            if (
              selectFrontTab(state)?.id !== tabId ||
              state.activeWorkspaceKey !== activeWorkspaceKey ||
              state.activeWorkspaceExecutionHostId !== activeWorkspaceExecutionHostId ||
              state.activeView !== activeView
            ) {
              consumeBotLinkItem(target)
            }
          }
        )
        const unsubscribe = useBotLinkItemTarget.subscribe((state) => {
          if (state.target !== target) {
            stop()
            unsubscribe()
            clearTimeout(timer)
          }
        })
        const timer = setTimeout(() => {
          if (useBotLinkItemTarget.getState().target === target) {
            consumeBotLinkItem(target)
            reportError()
          }
        }, 30_000)
      }
    })
    .catch(reportError)
}

export function downloadLibraryEntry(
  id: string,
  hash: string,
  t: Translate,
  reportError: () => void
): void {
  void window.api.htmlLibrary
    ?.download(id, hash)
    .then((saved) => {
      if (saved) {
        toast.success(t('htmlLibrary.downloaded', 'Artifact saved'))
      }
    })
    .catch(reportError)
}

export const artifactIcons = { html: FileCode2, image: Image, document: FileText, other: Package }

export function artifactCategoryLabel(category: ArtifactCategory, t: Translate): string {
  switch (category) {
    case 'html':
      return 'HTML'
    case 'image':
      return t('htmlLibrary.image', 'Images')
    case 'document':
      return t('htmlLibrary.document', 'Documents')
    case 'other':
      return t('htmlLibrary.other', 'Other')
  }
}

export function IconButton({
  label,
  children,
  onClick,
  disabled
}: {
  label: string
  children: React.ReactNode
  onClick: () => void
  disabled?: boolean
}): React.JSX.Element {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={label}
          onClick={onClick}
          disabled={disabled}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}
export function htmlSourceLabels(t: Translate): Record<HtmlSourceKind, string> {
  return {
    visual: t('htmlLibrary.visual', 'Visual'),
    attachment: t('htmlLibrary.attachment', 'Chat attachment'),
    session: t('htmlLibrary.file', 'Session file'),
    manual: t('htmlLibrary.manual', 'Imported'),
    directory: t('htmlLibrary.directory', 'Watched folder')
  }
}
