import { useEffect, useRef, useState } from 'react'
import { Download, MessageSquare, MoreHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent
} from '@/components/ui/dropdown-menu'
import { useTranslate, useIntlLocale } from '@/i18n/use-translate'
import { NativeChatVisualFrame } from '@/components/native-chat/media/visuals/NativeChatVisualFrame'
import type { NativeChatVisualDocument } from '@/components/native-chat/media/visuals/native-chat-visual-read-client'
import type {
  HtmlLibraryApi,
  HtmlLibraryAction,
  HtmlLibrarySnapshot
} from '../../../../../shared/html-library/html-library'
import { HtmlLibraryEditDialog } from './HtmlLibraryEditDialog'
import { Popover, PopoverAnchor } from '@/components/ui/popover'
import { TagEditorPopover } from '@/components/ui/tag-editor'
import {
  deliveryAnchor,
  entryTitle,
  preferredSource,
  type GalleryCard,
  type GalleryContext
} from './html-library-gallery'
import {
  downloadLibraryEntry,
  goToLibrarySourceChat,
  htmlSourceLabels,
  selectClass
} from './html-library-display'
import { toggleLibraryFold } from './HtmlLibraryGalleryCard'

export function HtmlLibraryPreview({
  card,
  data,
  context,
  api,
  selectBack,
  action,
  reportError
}: {
  card: GalleryCard
  data: HtmlLibrarySnapshot
  context: GalleryContext
  api: HtmlLibraryApi
  selectBack: () => void
  action: (action: HtmlLibraryAction, undo?: boolean) => Promise<void>
  reportError: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const locale = useIntlLocale()
  const [selection, setSelection] = useState<{ id: string; hash: string } | null>(null)
  const [themePreference, setThemePreference] = useState<'light' | 'dark' | 'follow'>('follow')
  const [visual, setVisual] = useState<NativeChatVisualDocument | null>(null)
  const [edit, setEdit] = useState(false)
  const [editTags, setEditTags] = useState(false)
  const [merge, setMerge] = useState(false)
  const theme = useRef<HTMLDivElement>(null)
  const entry = card.members.find((e) => e.id === selection?.id) ?? card.entry
  const revision =
    entry.revisions.find((r) => r.hash === selection?.hash) ?? entry.revisions.at(-1)!
  const hash = revision.hash
  const source = preferredSource(revision, context)
  const options = card.members.flatMap((e) =>
    e.revisions.map((r, index) => ({ entry: e, revision: r, index }))
  )
  const selectedIndex = options.findIndex(
    (o) => o.entry.id === entry.id && o.revision.hash === hash
  )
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
  const suggestedIds = new Set(
    data.suggestions.flatMap((suggestion) =>
      suggestion.first === entry.id
        ? [suggestion.second]
        : suggestion.second === entry.id
          ? [suggestion.first]
          : []
    )
  )
  const jump = (target: typeof source): void => {
    selectBack()
    goToLibrarySourceChat(target, reportError)
  }
  return (
    <>
      <div className="flex shrink-0 items-center gap-2 border-b px-4 py-2 pr-11">
        <DialogTitle className="min-w-0 flex-1" title={entryTitle(entry)}>
          <span className="block truncate">{entryTitle(entry)}</span>
        </DialogTitle>
        {options.length > 1 && (
          <select
            value={selectedIndex}
            className={`${selectClass} max-w-48 rounded-full`}
            aria-label={t('htmlLibrary.versions', 'Versions')}
            onChange={(e) => {
              const option = options[Number(e.target.value)]
              if (option) {
                setSelection({ id: option.entry.id, hash: option.revision.hash })
              }
            }}
          >
            {options.map((o, index) => (
              <option key={`${o.entry.id}:${o.revision.hash}`} value={index}>
                {card.members.length > 1
                  ? `${card.members.indexOf(o.entry) + 1}/${card.members.length} · `
                  : ''}
                {o.entry.revisions.length > 1 ? `v${o.index + 1} · ` : ''}
                {new Date(o.revision.createdAt).toLocaleString(locale)}
              </option>
            ))}
          </select>
        )}
        <Button
          variant="outline"
          size="xs"
          onClick={() => downloadLibraryEntry(entry.id, hash, t, reportError)}
        >
          <Download />
          {t('htmlLibrary.download', 'Download')}
        </Button>
        <Button
          variant="outline"
          size="xs"
          disabled={!source.sessionId || !source.workspaceId}
          onClick={() => jump(source)}
        >
          <MessageSquare />
          {deliveryAnchor(source)
            ? t('htmlLibrary.goToMessage', 'Go to delivery message')
            : t('htmlLibrary.openChat', 'Open source chat')}
        </Button>
        <Popover open={editTags} onOpenChange={setEditTags}>
          <DropdownMenu modal={false}>
            <PopoverAnchor asChild>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon-xs" aria-label={t('htmlLibrary.more', 'More')}>
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
            </PopoverAnchor>
            <DropdownMenuContent
              align="end"
              onCloseAutoFocus={(event) => {
                if (editTags) {
                  event.preventDefault()
                }
              }}
            >
              <DropdownMenuLabel className="max-w-64" title={source.path}>
                <span className="block truncate">
                  {sourceLabels[source.kind]} · {source.path.split(/[\\/]/).at(-1)}
                </span>
              </DropdownMenuLabel>
              <DropdownMenuItem onSelect={() => setEdit(true)}>
                {t('htmlLibrary.edit', 'Edit details')}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setEditTags(true)}>
                {t('htmlLibrary.tags', 'Tags')}…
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
                  void action({ kind: 'update', id: entry.id, metadata: { pinned: !entry.pinned } })
                }
              >
                {entry.pinned ? t('htmlLibrary.unpin', 'Unpin') : t('htmlLibrary.pin', 'Pin')}
              </DropdownMenuItem>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  {t('htmlLibrary.previewTheme', 'Preview theme')}
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <DropdownMenuItem onSelect={() => setThemePreference('follow')}>
                    {t('htmlLibrary.followTheme', 'Follow app')}
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setThemePreference('light')}>
                    {t('htmlLibrary.lightTheme', 'Light')}
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setThemePreference('dark')}>
                    {t('htmlLibrary.darkTheme', 'Dark')}
                  </DropdownMenuItem>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              {revision.sources.some((s) => s !== source && s.sessionId && s.workspaceId) && (
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>
                    {t('htmlLibrary.otherDeliveries', 'Other delivery locations')}
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent>
                    {revision.sources.map(
                      (s) =>
                        s !== source &&
                        s.sessionId &&
                        s.workspaceId && (
                          <DropdownMenuItem
                            key={JSON.stringify([
                              s.host,
                              s.workspaceId,
                              s.sessionId,
                              s.messageId,
                              s.path
                            ])}
                            onSelect={() => jump(s)}
                          >
                            {sourceLabels[s.kind]} · {s.path.split(/[\\/]/).at(-1)} ·{' '}
                            {new Date(s.observedAt).toLocaleString(locale)}
                          </DropdownMenuItem>
                        )
                    )}
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
              )}
              <DropdownMenuItem
                onSelect={() =>
                  void api
                    .openSource(entry.id, hash, revision.sources.indexOf(source))
                    .catch(reportError)
                }
              >
                {t('htmlLibrary.openSource', 'Open source file')}
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => void navigator.clipboard.writeText(source.path).catch(reportError)}
              >
                {t('htmlLibrary.copyPath', 'Copy source path')}
              </DropdownMenuItem>
              {card.foldKey && (
                <DropdownMenuItem
                  onSelect={() => {
                    toggleLibraryFold(card)
                    selectBack()
                  }}
                >
                  {card.separated
                    ? t('htmlLibrary.restoreFold', 'Fold same-name reports')
                    : t('htmlLibrary.separateFold', 'Show separately')}
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onSelect={() => setMerge(true)}>
                {suggestedIds.size
                  ? t('htmlLibrary.similarMerge', 'Similar reports and merge')
                  : t('htmlLibrary.merge', 'Merge as versions')}
              </DropdownMenuItem>
              {entry.revisions.length > 1 && (
                <DropdownMenuItem
                  onSelect={() => {
                    void action({ kind: 'split', id: entry.id, hash }, true)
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
          <TagEditorPopover
            tags={entry.tags}
            suggestions={[...new Set(card.members.flatMap((member) => member.tags))]}
            onChange={(delta) => action({ kind: 'tags', id: entry.id, delta }, false)}
          />
        </Popover>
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
              .sort((a, b) => Number(suggestedIds.has(b.id)) - Number(suggestedIds.has(a.id)))
              .map((e) => (
                <Button
                  className="w-full justify-start"
                  variant="ghost"
                  key={e.id}
                  onClick={() => {
                    void action({ kind: 'merge', first: entry.id, second: e.id }, true)
                    setMerge(false)
                    selectBack()
                  }}
                >
                  <span className="min-w-0 truncate">{entryTitle(e)}</span>
                  {suggestedIds.has(e.id) && (
                    <span className="ml-auto text-2xs text-muted-foreground">
                      {t('htmlLibrary.similar', 'Similar')}
                    </span>
                  )}
                </Button>
              ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
