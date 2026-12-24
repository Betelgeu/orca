import { useCallback, useEffect, useMemo, useState } from 'react'
import { CalendarClock, MoreHorizontal } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store/index'
import { selectFrontTab } from '@/store/slices/tabs/active-tab-selection'
import { useAppStoreFields, useAppStoreKey } from '@/store/use-app-store-keys'
import { useBotForWorkspace, useBotGroupForWorkspace } from '@/components/bots/bot-workspace'
import { useBotGroupMembers } from '@/components/bots/use-bot-group-members'
import type {
  HtmlLibraryAction,
  HtmlLibrarySnapshot
} from '../../../../../shared/html-library/html-library'
import { HtmlLibraryList } from './HtmlLibraryList'
import { HtmlLibraryPreview } from './HtmlLibraryPreview'
import type { GalleryCard, GalleryContext } from './html-library-gallery'
import { useHtmlLibrarySession, useHtmlLibraryView } from './html-library-view-state'
import { HtmlLibraryDirectories } from './HtmlLibraryDirectories'
import { ArtifactHistory } from './ArtifactHistory'
import { HTML_LIBRARY_GALLERY_PATH } from './html-library-display'
import { ORCA_BROWSER_BLANK_URL } from '../../../../../shared/browser/browser-blank-page'
import { findWorkspaceShowingDoc } from '@/lib/browser/documents/workspace-doc-tab-lookup'
import { activateBrowserWorkspaceTab } from '@/lib/browser/workspace/browser-workspace-tab-activation'

const EMPTY: HtmlLibrarySnapshot = { entries: [], suggestions: [], directories: [] }
export default function HtmlLibraryWorkspacePanel({
  history = false
}: {
  history?: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const workspace = useAppStoreKey('activeWorkspaceKey')
  const tab = useAppStoreFields(
    [
      'activeView',
      'activeWorkspaceKey',
      'activeWorktreeId',
      'activeGroupIdByWorktree',
      'groupsByWorktree',
      'unifiedTabsByWorktree'
    ],
    selectFrontTab
  )
  const activeSession = tab?.contentType === 'agent-session' ? tab.entityId : undefined
  const bot = useBotForWorkspace(workspace)
  const group = useBotGroupForWorkspace(workspace)
  const groupMembers = useBotGroupMembers(group)
  const groupId = group?.id
  const sidebarScope = useHtmlLibraryView((state) => state.scope)
  const [historyScope, setHistoryScope] = useState<GalleryContext['scope']>('all')
  const scope = history ? historyScope : sidebarScope
  const update = useHtmlLibraryView((state) => state.update)
  const session = useHtmlLibrarySession(workspace, activeSession, groupId)
  const setScope = (next: typeof scope): void =>
    history ? setHistoryScope(next) : update({ scope: next })
  const [data, setData] = useState(EMPTY)
  const [quick, setQuick] = useState<GalleryCard | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const [directories, setDirectories] = useState(false)
  const api = window.api.htmlLibrary
  const refresh = useCallback(async () => {
    if (api) {
      setData(await api.list())
    }
  }, [api])
  useEffect(() => {
    void refresh().catch(() => setError(true))
    const unsubscribe = api?.onChanged(() => void refresh().catch(() => {}))
    return () => unsubscribe?.()
  }, [api, refresh])
  useEffect(() => {
    setQuick(null)
  }, [workspace, groupId, activeSession])
  const perform = async (operation: () => Promise<HtmlLibrarySnapshot>): Promise<void> => {
    setBusy(true)
    setError(false)
    try {
      setData(await operation())
    } catch {
      setError(true)
    }
    setBusy(false)
  }
  const action = async (change: HtmlLibraryAction, undo = false): Promise<void> => {
    if (!api) {
      return
    }
    try {
      setData(await api.action(change))
      if (undo) {
        toast(t('htmlLibrary.updated', 'Library updated'), {
          action: {
            label: t('htmlLibrary.undo', 'Undo'),
            onClick: () => void action({ kind: 'undo' })
          }
        })
      }
    } catch {
      setError(true)
    }
  }
  const importFiles = (paths?: string[]): void => {
    if (api) {
      void perform(() =>
        api.import({ workspaceId: workspace ?? undefined, sessionId: session }, paths)
      )
    }
  }
  const groupSessions = useMemo(
    () =>
      new Set(
        group
          ? [
              ...group.members.map((m) => m.sessionId),
              ...(group.threads ?? []).flatMap((thread) => thread.members.map((m) => m.sessionId))
            ]
          : []
      ),
    [group]
  )
  const groupWorkspaces = useMemo(
    () =>
      new Set(
        groupMembers
          .filter((member) => member.hostId === 'local')
          .map((member) => `folder:${member.folderWorkspaceId}`)
      ),
    [groupMembers]
  )
  const context: GalleryContext = { scope, session, workspace, groupSessions, groupWorkspaces }
  const currentEntry = quick && data.entries.find((e) => e.id === quick.entry.id)
  const quickCard =
    currentEntry && quick
      ? {
          ...quick,
          entry: currentEntry,
          members: quick.members.flatMap(
            (member) => data.entries.find((e) => e.id === member.id) ?? []
          )
        }
      : null
  const reportError = useCallback((): void => {
    toast.error(t('htmlLibrary.error', 'Could not complete the operation. Try again.'))
  }, [t])
  const workspaceLabel = group
    ? t('htmlLibrary.groupScope', 'Group')
    : bot
      ? t('htmlLibrary.botScope', 'Current bot')
      : t('htmlLibrary.workspace', 'Workspace')
  const openHistory = (): void => {
    const state = useAppStore.getState()
    if (!state.activeWorktreeId) {
      return
    }
    const worktreeId = state.activeWorktreeId
    const docLocation = {
      kind: 'workspace-doc' as const,
      worktreeId,
      filePath: HTML_LIBRARY_GALLERY_PATH
    }
    const existing = findWorkspaceShowingDoc(state, docLocation)
    if (existing && activateBrowserWorkspaceTab({ worktreeId, ...existing })) {
      return
    }
    state.createBrowserTab(worktreeId, ORCA_BROWSER_BLANK_URL, {
      docLocation,
      title: t('htmlLibrary.history', 'Artifact history'),
      browserRuntimeEnvironmentId: null,
      activate: true
    })
  }
  if (!api) {
    return (
      <div className="p-4 text-xs text-muted-foreground">
        {t('htmlLibrary.unavailable', 'Artifact library is available on the desktop host.')}
      </div>
    )
  }
  return (
    <div
      className="flex min-h-0 flex-1 flex-col overflow-hidden bg-background text-sm"
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes('Files')) {
          event.preventDefault()
        }
      }}
      onDrop={(event) => {
        event.preventDefault()
        event.stopPropagation()
        const paths = Array.from(event.dataTransfer.files)
          .map((f) => window.api.fs.getPathForFile?.(f))
          .filter((p): p is string => Boolean(p))
        if (paths.length) {
          importFiles(paths)
        }
      }}
    >
      <div className="flex min-h-10 shrink-0 items-center gap-1 px-3 py-1.5">
        <span className="min-w-0 flex-1 truncate font-medium">
          {history
            ? t('htmlLibrary.history', 'Artifact history')
            : t('htmlLibrary.title', 'Artifact Library')}
        </span>
        {!history && (
          <Button variant="ghost" size="xs" onClick={openHistory}>
            <CalendarClock />
            {t('htmlLibrary.history', 'Artifact history')}
          </Button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-xs" aria-label={t('htmlLibrary.more', 'More')}>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem disabled={busy} onSelect={() => importFiles()}>
              {t('htmlLibrary.import', 'Import artifacts')}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setDirectories(true)}>
              {t('htmlLibrary.folders', 'Watched folders')}
            </DropdownMenuItem>
            <DropdownMenuItem disabled={busy} onSelect={() => void perform(api.organize)}>
              {data.organizing
                ? t('htmlLibrary.cancelOrganize', 'Cancel AI organization')
                : t('htmlLibrary.organize', 'AI organize')}
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => void action({ kind: 'autoOrganize', enabled: !data.autoOrganize })}
            >
              {data.autoOrganize
                ? t('htmlLibrary.disableAuto', 'Disable background AI organization')
                : t('htmlLibrary.enableAuto', 'Enable background AI organization')}
            </DropdownMenuItem>
            <DropdownMenuItem disabled={busy} onSelect={() => void perform(api.list)}>
              {t('htmlLibrary.refresh', 'Refresh')}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setScope('hidden')}>
              {t('htmlLibrary.hidden', 'Hidden')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {error && (
        <div role="alert" className="border-b px-3 py-2 text-xs text-destructive">
          {t('htmlLibrary.error', 'Could not complete the operation. Try again.')}
        </div>
      )}
      {history ? (
        <ArtifactHistory
          data={data}
          context={context}
          setScope={setScope}
          workspaceLabel={workspaceLabel}
          quickLook={setQuick}
          action={action}
        />
      ) : (
        <HtmlLibraryList
          data={data}
          context={context}
          setScope={setScope}
          workspaceLabel={workspaceLabel}
          quickLook={setQuick}
          action={action}
          importFiles={() => importFiles()}
        />
      )}
      <Dialog
        open={Boolean(quickCard)}
        onOpenChange={(open) => {
          if (!open) {
            setQuick(null)
          }
        }}
      >
        <DialogContent
          aria-describedby={undefined}
          surface="panel"
          className="flex h-[85dvh] flex-col overflow-hidden sm:max-w-[min(1100px,calc(100%-2rem))]"
        >
          {quickCard && (
            <HtmlLibraryPreview
              key={quickCard.entry.id}
              card={quickCard}
              data={data}
              context={context}
              api={api}
              selectBack={() => setQuick(null)}
              action={action}
              reportError={reportError}
            />
          )}
        </DialogContent>
      </Dialog>
      <HtmlLibraryDirectories
        open={directories}
        setOpen={setDirectories}
        directories={data.directories}
        remove={(path) => void action({ kind: 'removeDirectory', path })}
        add={() => void perform(api.addDirectory)}
      />
    </div>
  )
}
