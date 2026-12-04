import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  FolderPlus,
  Grid2X2,
  List,
  Maximize2,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Sparkles,
  Square
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store/index'
import { selectFrontTab } from '@/store/slices/tabs/active-tab-selection'
import { useBotForWorkspace, useBotGroupForWorkspace } from '@/components/bots/bot-workspace'
import { useBotGroupMembers } from '@/components/bots/use-bot-group-members'
import type {
  HtmlLibraryAction,
  HtmlLibrarySnapshot
} from '../../../../../shared/html-library/html-library'
import { HtmlLibraryList } from './HtmlLibraryList'
import { HtmlLibraryPreview } from './HtmlLibraryPreview'
import {
  entryTitle,
  IconButton,
  HTML_LIBRARY_GALLERY_PATH,
  openLibraryEntry,
  openLibraryPage
} from './html-library-display'
import { useHtmlLibrarySession, useHtmlLibraryView } from './html-library-view-state'
import { HtmlLibraryThumbnail } from './HtmlLibraryThumbnail'
import { HtmlLibraryNavigation } from './HtmlLibraryNavigation'
import { HtmlLibraryDirectories } from './HtmlLibraryDirectories'

const EMPTY: HtmlLibrarySnapshot = { entries: [], suggestions: [], directories: [] }
export default function HtmlLibraryPanel({ wide = false }: { wide?: boolean }): React.JSX.Element {
  const t = useTranslate()
  const workspace = useAppStore((s) => s.activeWorkspaceKey)
  const tab = useAppStore(selectFrontTab)
  const activeSession = tab?.contentType === 'agent-session' ? tab.entityId : undefined
  const bot = useBotForWorkspace(workspace)
  const group = useBotGroupForWorkspace(workspace)
  const groupMembers = useBotGroupMembers(group)
  const groupId = group?.id
  const scope = useHtmlLibraryView((state) => state.scope)
  const gallery = useHtmlLibraryView((state) => state.gallery)
  const update = useHtmlLibraryView((state) => state.update)
  const session = useHtmlLibrarySession(workspace, activeSession, groupId)
  const setScope = (next: typeof scope): void => update({ scope: next })
  const [data, setData] = useState(EMPTY)
  const [selected, setSelected] = useState<string | null>(null)
  const [quick, setQuick] = useState<string | null>(null)
  const [visibleIds, setVisibleIds] = useState<string[]>([])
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
    setSelected(null)
    setQuick(null)
  }, [workspace, groupId])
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
  const entry = data.entries.find((e) => e.id === selected)
  const quickEntry = data.entries.find((e) => e.id === quick)
  const visibleEntries = visibleIds.flatMap(
    (id) => data.entries.find((candidate) => candidate.id === id) ?? []
  )
  const openQuick = (id: string, ids: string[]): void => {
    setVisibleIds(ids)
    setQuick(id)
  }
  const selectEntry = (id: string, ids: string[]): void => {
    setVisibleIds(ids)
    if (wide) {
      setQuick(id)
    } else {
      setSelected(id)
    }
  }
  const selectBack = (): void => setSelected(null)
  const reportError = useCallback((): void => setError(true), [])
  const workspaceLabel = group
    ? t('htmlLibrary.groupScope', 'Group')
    : bot
      ? t('htmlLibrary.botScope', 'Current bot')
      : t('htmlLibrary.workspace', 'Workspace')
  if (!api) {
    return (
      <div className="p-4 text-xs text-muted-foreground">
        {t('htmlLibrary.unavailable', 'HTML library is available on the desktop host.')}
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
          .filter((f) => /\.html$/i.test(f.name))
          .map((f) => window.api.fs.getPathForFile?.(f))
          .filter((p): p is string => Boolean(p))
        if (paths.length) {
          importFiles(paths)
        }
      }}
    >
      <div className="flex min-h-10 shrink-0 flex-wrap items-center gap-1 px-3 py-1.5">
        {entry && (
          <IconButton label={t('htmlLibrary.back', 'Back')} onClick={selectBack}>
            <ArrowLeft />
          </IconButton>
        )}
        <span className="min-w-0 flex-1 truncate font-medium">
          {entry ? entryTitle(entry) : t('htmlLibrary.title', 'HTML Library')}
        </span>
        {entry ? (
          <HtmlLibraryNavigation
            id={entry.id}
            navigate={setSelected}
            visibleEntries={visibleEntries}
          />
        ) : (
          <>
            <Button
              variant="secondary-pill"
              size="xs"
              aria-label={t('htmlLibrary.import', 'Import HTML')}
              onClick={() => importFiles()}
              disabled={busy}
            >
              <Plus />
              {t('htmlLibrary.add', 'Add')}
            </Button>
            <IconButton
              label={
                gallery
                  ? t('htmlLibrary.listView', 'List view')
                  : t('htmlLibrary.galleryView', 'Gallery view')
              }
              onClick={() => update({ gallery: !gallery })}
            >
              {gallery ? <List /> : <Grid2X2 />}
            </IconButton>
            {!wide && (
              <IconButton
                label={t('htmlLibrary.wideGallery', 'Wide gallery')}
                onClick={() =>
                  openLibraryPage(
                    workspace,
                    HTML_LIBRARY_GALLERY_PATH,
                    t('htmlLibrary.title', 'HTML Library')
                  )
                }
              >
                <Maximize2 />
              </IconButton>
            )}
            <IconButton
              label={
                data.organizing
                  ? t('htmlLibrary.cancelOrganize', 'Cancel AI organization')
                  : t('htmlLibrary.organize', 'AI organize')
              }
              onClick={() => void perform(api.organize)}
              disabled={busy}
            >
              {data.organizing ? <Square /> : <Sparkles />}
            </IconButton>
            <IconButton
              label={t('htmlLibrary.refresh', 'Refresh')}
              onClick={() => void perform(api.list)}
              disabled={busy}
            >
              <RefreshCw className={busy ? 'animate-spin' : ''} />
            </IconButton>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon-xs" aria-label={t('htmlLibrary.more', 'More')}>
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onSelect={() =>
                    void action({ kind: 'autoOrganize', enabled: !data.autoOrganize })
                  }
                >
                  {data.autoOrganize
                    ? t('htmlLibrary.disableAuto', 'Disable background AI organization')
                    : t('htmlLibrary.enableAuto', 'Enable background AI organization')}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setDirectories(true)}>
                  <FolderPlus />
                  {t('htmlLibrary.folders', 'Watched folders')}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => {
                    selectBack()
                    setScope('hidden')
                  }}
                >
                  {t('htmlLibrary.hidden', 'Hidden')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        )}
      </div>
      {error && (
        <div role="alert" className="border-b px-3 py-2 text-xs text-destructive">
          {t('htmlLibrary.error', 'Could not complete the operation. Try again.')}
        </div>
      )}
      {entry && (
        <>
          <HtmlLibraryPreview
            key={entry.id}
            entry={entry}
            data={data}
            workspace={workspace}
            api={api}
            selectBack={selectBack}
            action={action}
            reportError={reportError}
          />
          <div className="scrollbar-sleek flex shrink-0 gap-2 overflow-x-auto border-t p-2">
            {visibleEntries.map((candidate) => (
              <button
                key={candidate.id}
                type="button"
                aria-label={entryTitle(candidate)}
                onClick={() => setSelected(candidate.id)}
                className={`w-20 shrink-0 rounded-xl ${candidate.id === entry.id ? 'ring-2 ring-ring' : ''}`}
              >
                <HtmlLibraryThumbnail
                  key={candidate.revisions.at(-1)!.hash}
                  hash={candidate.revisions.at(-1)!.hash}
                />
              </button>
            ))}
          </div>
        </>
      )}
      <div className={`min-h-0 flex-1 flex-col ${entry ? 'hidden' : 'flex'}`}>
        <HtmlLibraryList
          data={data}
          scope={scope}
          setScope={setScope}
          session={session}
          workspace={workspace}
          groupSessions={groupSessions}
          groupWorkspaces={groupWorkspaces}
          workspaceLabel={workspaceLabel}
          select={selectEntry}
          quickLook={openQuick}
          openWide={(candidate) =>
            openLibraryEntry(workspace, candidate, candidate.revisions.at(-1)!.hash)
          }
          action={action}
          importFiles={() => importFiles()}
        />
      </div>
      <Dialog
        open={Boolean(quickEntry)}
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
          {quickEntry && (
            <>
              <div className="flex shrink-0 items-center gap-3 border-b px-4 py-2 pr-12">
                <HtmlLibraryNavigation
                  id={quickEntry.id}
                  navigate={setQuick}
                  visibleEntries={visibleEntries}
                  labels
                />
                <DialogTitle className="min-w-0 flex-1">
                  <span className="block truncate">{entryTitle(quickEntry)}</span>
                </DialogTitle>
              </div>
              <HtmlLibraryPreview
                key={quickEntry.id}
                entry={quickEntry}
                data={data}
                workspace={workspace}
                api={api}
                selectBack={() => setQuick(null)}
                closeOnWide
                action={action}
                reportError={reportError}
              />
            </>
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
