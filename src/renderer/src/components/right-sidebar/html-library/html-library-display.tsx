import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type {
  HtmlEntry,
  HtmlSource,
  HtmlSourceKind
} from '../../../../../shared/html-library/html-library'
import type { Translate } from '@/i18n/use-translate'
import { useAppStore } from '@/store'
import { ORCA_BROWSER_BLANK_URL } from '../../../../../shared/browser/browser-blank-page'
import { normalizeWorkspaceSessionKeyToWorkspaceId } from '../../../../../shared/workspace/identity/workspace-scope'
import { htmlLibrarySnapshotPath } from '../../../../../shared/html-library/html-library'
import { openExistingStructuredSession } from '@/lib/agent-session/open/open-existing-structured-session'

export type Scope = 'session' | 'workspace' | 'all' | 'favorites' | 'hidden'
export const selectClass =
  'h-7 min-w-0 max-w-full rounded-md border border-input bg-background px-1.5 text-xs'
export const entryTitle = (entry: HtmlEntry): string =>
  entry.title ?? entry.revisions.at(-1)?.suggestedTitle ?? entry.revisions.at(-1)?.title ?? ''

export const HTML_LIBRARY_GALLERY_PATH = '/.orca-html-library/gallery'

export function openLibraryPage(workspace: string | null, path: string, title: string): void {
  if (!workspace) {
    return
  }
  const state = useAppStore.getState()
  const worktreeId = normalizeWorkspaceSessionKeyToWorkspaceId(workspace)
  if (path === HTML_LIBRARY_GALLERY_PATH) {
    const browser = state.browserTabsByWorktree[worktreeId]?.find(
      (tab) => tab.docLocation?.filePath === path
    )
    const tab =
      browser &&
      state.unifiedTabsByWorktree[worktreeId]?.find(
        (candidate) => candidate.contentType === 'browser' && candidate.entityId === browser.id
      )
    if (browser && tab) {
      state.activateTab(tab.id)
      state.setActiveBrowserTab(browser.id, worktreeId)
      return
    }
  }
  state.createBrowserTab(worktreeId, ORCA_BROWSER_BLANK_URL, {
    docLocation: { kind: 'workspace-doc', worktreeId, filePath: path },
    title,
    browserRuntimeEnvironmentId: null,
    activate: true
  })
}

export function openLibraryEntry(workspace: string | null, entry: HtmlEntry, hash: string): void {
  openLibraryPage(workspace, htmlLibrarySnapshotPath(hash), entryTitle(entry))
}

export function goToLibrarySourceChat(source: HtmlSource, reportError: () => void): void {
  if (!source.sessionId || !source.workspaceId) {
    return
  }
  void openExistingStructuredSession(
    {
      sessionId: source.sessionId,
      workspaceId: normalizeWorkspaceSessionKeyToWorkspaceId(source.workspaceId)
    },
    {
      target: { kind: 'local' },
      present: (outcome) => {
        if (outcome !== 'activated') {
          reportError()
        }
      }
    }
  ).catch(reportError)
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
