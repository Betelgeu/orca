import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Maximize2, MoreHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { useTranslate, useIntlLocale } from '@/i18n/use-translate'
import { useAppStore } from '@/store/index'
import { NativeChatVisualFrame } from '@/components/native-chat/media/visuals/NativeChatVisualFrame'
import type { NativeChatVisualDocument } from '@/components/native-chat/media/visuals/native-chat-visual-read-client'
import {
  htmlLibrarySnapshotPath,
  type HtmlEntry,
  type HtmlLibraryApi,
  type HtmlLibraryAction,
  type HtmlLibrarySnapshot
} from '../../../../../shared/html-library/html-library'
import { ORCA_BROWSER_BLANK_URL } from '../../../../../shared/browser/browser-blank-page'
import { normalizeWorkspaceSessionKeyToWorkspaceId } from '../../../../../shared/workspace/identity/workspace-scope'
import { HtmlLibraryEditDialog } from './HtmlLibraryEditDialog'
import { openExistingStructuredSession } from '@/lib/agent-session/open/open-existing-structured-session'
import { entryTitle, htmlSourceLabels, IconButton, selectClass } from './html-library-display'

export function HtmlLibraryPreview({
  entry,
  data,
  workspace,
  api,
  selectBack,
  action,
  reportError
}: {
  entry: HtmlEntry
  data: HtmlLibrarySnapshot
  workspace: string | null
  api: HtmlLibraryApi
  selectBack: () => void
  action: (action: HtmlLibraryAction, undo?: boolean) => Promise<void>
  reportError: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const locale = useIntlLocale()
  const [revisionHash, setRevisionHash] = useState<string | null>(null)
  const [sourceIndex, setSourceIndex] = useState(0)
  const [themePreference, setThemePreference] = useState<'light' | 'dark' | 'follow'>('follow')
  const [visual, setVisual] = useState<NativeChatVisualDocument | null>(null)
  const [edit, setEdit] = useState(false)
  const [merge, setMerge] = useState(false)
  const theme = useRef<HTMLDivElement>(null)
  const revision = entry.revisions.find((r) => r.hash === revisionHash) ?? entry.revisions.at(-1)!
  const hash = revision.hash
  const source = revision.sources[sourceIndex] ?? revision.sources[0]
  useEffect(() => {
    setVisual(null)
    let alive = true
    void api
      .read(hash)
      .then((doc) => {
        if (alive) {
          setVisual(doc)
        }
      })
      .catch(() => {
        if (alive) {
          reportError()
        }
      })
    return () => {
      alive = false
    }
  }, [api, hash, reportError])
  const sourceLabels = htmlSourceLabels(t)
  const openWide = (): void => {
    if (!entry || !revision || !workspace) {
      return
    }
    const state = useAppStore.getState()
    const worktreeId = normalizeWorkspaceSessionKeyToWorkspaceId(workspace)
    const filePath = htmlLibrarySnapshotPath(revision.hash)
    state.createBrowserTab(worktreeId, ORCA_BROWSER_BLANK_URL, {
      docLocation: { kind: 'workspace-doc', worktreeId, filePath },
      title: entryTitle(entry),
      browserRuntimeEnvironmentId: null,
      activate: true
    })
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="flex flex-wrap items-center gap-1 border-b px-2 py-1.5">
        <select
          value={revision.hash}
          className={selectClass}
          aria-label={t('htmlLibrary.versions', 'Versions')}
          onChange={(e) => {
            setRevisionHash(e.target.value)
            setSourceIndex(0)
          }}
        >
          {entry.revisions.map((r, index) => (
            <option key={r.hash} value={r.hash}>
              v{index + 1} · {new Date(r.createdAt).toLocaleDateString(locale)}
            </option>
          ))}
        </select>
        <select
          className={selectClass}
          value={themePreference}
          aria-label={t('htmlLibrary.previewTheme', 'Preview theme')}
          onChange={(e) => {
            const value = e.target.value
            if (value === 'light' || value === 'dark' || value === 'follow') {
              setThemePreference(value)
            }
          }}
        >
          <option value="follow">{t('htmlLibrary.followTheme', 'Follow app')}</option>
          <option value="light">{t('htmlLibrary.lightTheme', 'Light')}</option>
          <option value="dark">{t('htmlLibrary.darkTheme', 'Dark')}</option>
        </select>
        <span className="flex-1" />
        <IconButton label={t('htmlLibrary.wide', 'Wide preview')} onClick={openWide}>
          <Maximize2 />
        </IconButton>
        <IconButton
          label={t('htmlLibrary.external', 'Open in browser')}
          onClick={() => void api.openExternal(revision.hash).catch(reportError)}
        >
          <ArrowUpRight />
        </IconButton>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-xs" aria-label={t('htmlLibrary.more', 'More')}>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => setEdit(true)}>
              {t('htmlLibrary.edit', 'Edit details')}
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() =>
                void action({
                  kind: 'update',
                  id: entry.id,
                  metadata: { pinned: !entry.pinned }
                })
              }
            >
              {entry.pinned ? t('htmlLibrary.unpin', 'Unpin') : t('htmlLibrary.pin', 'Pin')}
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() =>
                void action({
                  kind: 'update',
                  id: entry.id,
                  metadata: { favorite: !entry.favorite }
                })
              }
            >
              {entry.favorite
                ? t('htmlLibrary.unfavorite', 'Remove favorite')
                : t('htmlLibrary.favorite', 'Favorite')}
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() =>
                void api.openSource(entry.id, revision.hash, sourceIndex).catch(reportError)
              }
            >
              {t('htmlLibrary.openSource', 'Open source file')}
            </DropdownMenuItem>
            {source && (
              <DropdownMenuItem onSelect={() => void navigator.clipboard.writeText(source.path)}>
                {t('htmlLibrary.copyPath', 'Copy source path')}
              </DropdownMenuItem>
            )}
            {source?.sessionId && source.workspaceId && (
              <DropdownMenuItem
                onSelect={() => {
                  void openExistingStructuredSession(
                    {
                      sessionId: source.sessionId!,
                      workspaceId: normalizeWorkspaceSessionKeyToWorkspaceId(source.workspaceId!)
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
                }}
              >
                {t('htmlLibrary.goToChat', 'Go to source chat')}
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onSelect={() => setMerge(true)}>
              {t('htmlLibrary.merge', 'Merge as versions')}
            </DropdownMenuItem>
            {entry.revisions.length > 1 && (
              <DropdownMenuItem
                onSelect={() => {
                  void action({ kind: 'split', id: entry.id, hash: revision.hash }, true)
                  selectBack()
                }}
              >
                {t('htmlLibrary.split', 'Split this version')}
              </DropdownMenuItem>
            )}
            <DropdownMenuItem
              onSelect={() => {
                void action(
                  { kind: 'update', id: entry.id, metadata: { hidden: !entry.hidden } },
                  true
                )
                selectBack()
              }}
            >
              {entry.hidden ? t('htmlLibrary.restore', 'Restore') : t('htmlLibrary.hide', 'Hide')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div className="border-b px-3 py-1.5 text-xs text-muted-foreground">
        {revision.sources.length > 1 ? (
          <select
            className={`${selectClass} w-full`}
            aria-label={t('htmlLibrary.sources', 'Sources')}
            value={sourceIndex}
            onChange={(e) => setSourceIndex(Number(e.target.value))}
          >
            {revision.sources.map((s, index) => (
              <option
                key={JSON.stringify([s.host, s.path, s.workspaceId, s.sessionId, s.messageId])}
                value={index}
              >
                {sourceLabels[s.kind]} · {s.path.split(/[\\/]/).at(-1)}{' '}
                {s.sessionId ? `· ${s.sessionId.slice(0, 8)}` : ''}
              </option>
            ))}
          </select>
        ) : (
          <div className="truncate" title={source.path}>
            {sourceLabels[source.kind]} · {source.path.split(/[\\/]/).at(-1)}
          </div>
        )}
      </div>
      <div
        ref={theme}
        data-native-chat-scheme={themePreference === 'follow' ? undefined : themePreference}
        className="native-chat-appearance min-h-0 flex-1 overflow-hidden"
      >
        {visual && (
          <NativeChatVisualFrame
            title={entryTitle(entry)}
            document={visual}
            themeScope={theme}
            fixedViewport
            onRetired={() => {
              setVisual(null)
              reportError()
            }}
          />
        )}
      </div>
      {edit && (
        <HtmlLibraryEditDialog
          entry={entry}
          open={edit}
          onClose={() => setEdit(false)}
          onSave={(metadata) => void action({ kind: 'update', id: entry.id, metadata }, true)}
        />
      )}
      <Dialog open={merge} onOpenChange={setMerge}>
        <DialogContent aria-describedby={undefined}>
          <DialogTitle>{t('htmlLibrary.merge', 'Merge as versions')}</DialogTitle>
          <div className="scrollbar-sleek max-h-72 overflow-auto">
            {data.entries
              .filter((e) => e.id !== entry.id && !e.hidden)
              .map((e) => (
                <Button
                  className="w-full justify-start"
                  variant="ghost"
                  key={e.id}
                  onClick={() => {
                    void action({ kind: 'merge', first: entry.id, second: e.id }, true)
                    setMerge(false)
                  }}
                >
                  <span className="min-w-0 truncate">{entryTitle(e)}</span>
                </Button>
              ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
