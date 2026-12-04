import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  FolderPlus,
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
import { entryTitle, IconButton, type Scope } from './html-library-display'

const EMPTY: HtmlLibrarySnapshot = { entries: [], suggestions: [], directories: [] }
export default function HtmlLibraryPanel(): React.JSX.Element {
  const t = useTranslate()
  const workspace = useAppStore((s) => s.activeWorkspaceKey)
  const tab = useAppStore(selectFrontTab)
  const session = tab?.contentType === 'agent-session' ? tab.entityId : undefined
  const bot = useBotForWorkspace(workspace)
  const group = useBotGroupForWorkspace(workspace)
  const groupMembers = useBotGroupMembers(group)
  const groupId = group?.id
  const [scope, setScope] = useState<Scope>(session ? 'session' : 'workspace')
  const [data, setData] = useState(EMPTY)
  const [selected, setSelected] = useState<string | null>(null)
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
    const timer = setInterval(() => void refresh().catch(() => {}), 5000)
    return () => clearInterval(timer)
  }, [refresh])
  useEffect(() => {
    setScope(session && !groupId ? 'session' : 'workspace')
    setSelected(null)
  }, [workspace, session, groupId])
  const perform = async (operation: () => Promise<HtmlLibrarySnapshot>): Promise<void> => {
    setBusy(true)
    setError(false)
    try {
      setData(await operation())
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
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
      className="flex min-h-0 flex-1 flex-col overflow-hidden text-sm"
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
      <div className="flex h-9 shrink-0 items-center gap-1 border-b px-3">
        {entry && (
          <IconButton label={t('htmlLibrary.back', 'Back')} onClick={selectBack}>
            <ArrowLeft />
          </IconButton>
        )}
        <span className="min-w-0 flex-1 truncate font-medium">
          {entry ? entryTitle(entry) : t('htmlLibrary.title', 'HTML Library')}
        </span>
        <IconButton
          label={t('htmlLibrary.import', 'Import HTML')}
          onClick={() => importFiles()}
          disabled={busy}
        >
          <Plus />
        </IconButton>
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
              onSelect={() => void action({ kind: 'autoOrganize', enabled: !data.autoOrganize })}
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
      </div>
      {error && (
        <div role="alert" className="border-b px-3 py-2 text-xs text-destructive">
          {t('htmlLibrary.error', 'Could not complete the operation. Try again.')}
        </div>
      )}
      {entry ? (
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
      ) : (
        <HtmlLibraryList
          data={data}
          scope={scope}
          setScope={setScope}
          session={session}
          workspace={workspace}
          groupSessions={groupSessions}
          groupWorkspaces={groupWorkspaces}
          workspaceLabel={workspaceLabel}
          select={setSelected}
          action={action}
          importFiles={() => importFiles()}
        />
      )}
      <Dialog open={directories} onOpenChange={setDirectories}>
        <DialogContent aria-describedby={undefined}>
          <DialogTitle>{t('htmlLibrary.folders', 'Watched folders')}</DialogTitle>
          <div className="scrollbar-sleek max-h-72 space-y-2 overflow-auto">
            {data.directories.map((path) => (
              <div className="flex items-center gap-2" key={path}>
                <span className="min-w-0 flex-1 truncate text-xs" title={path}>
                  {path}
                </span>
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={() => void action({ kind: 'removeDirectory', path })}
                >
                  {t('htmlLibrary.removeFolder', 'Remove')}
                </Button>
              </div>
            ))}
          </div>
          <Button variant="outline" onClick={() => void perform(api.addDirectory)}>
            <FolderPlus />
            {t('htmlLibrary.addFolder', 'Add folder')}
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  )
}
