import { CheckCircle2, Circle, Eye, Maximize2, MoreHorizontal, Pin, Star } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { useTranslate, useIntlLocale } from '@/i18n/use-translate'
import type { HtmlEntry, HtmlLibraryAction } from '../../../../../shared/html-library/html-library'
import { HtmlLibraryThumbnail } from './HtmlLibraryThumbnail'
import { HtmlLibraryEditDialog } from './HtmlLibraryEditDialog'
import {
  entryTitle,
  goToLibrarySourceChat,
  htmlSourceLabels,
  IconButton
} from './html-library-display'

export function HtmlLibraryGalleryCard({
  entry: e,
  select,
  quickLook,
  openWide,
  action,
  isSelected
}: {
  entry: HtmlEntry
  select: () => void
  quickLook: () => void
  openWide: () => void
  action: (action: HtmlLibraryAction, undo?: boolean) => Promise<void>
  isSelected?: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const locale = useIntlLocale()
  const sourceLabels = htmlSourceLabels(t)
  const latest = e.revisions.at(-1)!
  const source = latest.sources[0]
  const reportError = (): void => {
    toast.error(t('htmlLibrary.error', 'Could not complete the operation. Try again.'))
  }
  const [edit, setEdit] = useState(false)
  return (
    <article className="group min-w-0">
      <div className="relative">
        <button
          type="button"
          className="block w-full rounded-xl focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={entryTitle(e)}
          aria-pressed={isSelected}
          onClick={() => select()}
          onKeyDown={(event) => {
            if (event.key === ' ' && isSelected === undefined) {
              event.preventDefault()
              quickLook()
            }
          }}
        >
          <HtmlLibraryThumbnail key={latest.hash} hash={latest.hash} />
        </button>
        {isSelected !== undefined && (
          <span className="pointer-events-none absolute right-2 top-2 rounded-full border bg-background/90 p-1">
            {isSelected ? <CheckCircle2 className="size-4" /> : <Circle className="size-4" />}
          </span>
        )}
        {(e.pinned || e.revisions.length > 1) && (
          <span className="pointer-events-none absolute left-2 top-2 flex items-center gap-1 rounded-full border bg-background/90 px-2 py-0.5 text-2xs backdrop-blur">
            {e.pinned && <Pin className="size-3" />}
            {e.revisions.length > 1 && `v${e.revisions.length}`}
          </span>
        )}
        <div className="absolute bottom-2 right-2 flex items-center gap-0.5 rounded-full border bg-background/90 p-0.5 backdrop-blur transition-opacity motion-reduce:transition-none [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-within:opacity-100">
          <IconButton label={t('htmlLibrary.quickLook', 'Quick look')} onClick={() => quickLook()}>
            <Eye />
          </IconButton>
          <IconButton label={t('htmlLibrary.wide', 'Wide preview')} onClick={() => openWide()}>
            <Maximize2 />
          </IconButton>
          <IconButton
            label={e.pinned ? t('htmlLibrary.unpin', 'Unpin') : t('htmlLibrary.pin', 'Pin')}
            onClick={() =>
              void action({ kind: 'update', id: e.id, metadata: { pinned: !e.pinned } })
            }
          >
            <Pin className={e.pinned ? 'fill-current' : ''} />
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
              <DropdownMenuItem onSelect={quickLook}>
                {t('htmlLibrary.versions', 'Versions')} ·{' '}
                {t('htmlLibrary.merge', 'Merge as versions')}
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() =>
                  void window.api.htmlLibrary?.openSource(e.id, latest.hash, 0).catch(reportError)
                }
              >
                {t('htmlLibrary.openSource', 'Open source file')}
              </DropdownMenuItem>
              {source.sessionId && source.workspaceId && (
                <DropdownMenuItem onSelect={() => goToLibrarySourceChat(source, reportError)}>
                  {t('htmlLibrary.goToChat', 'Go to source chat')}
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                onSelect={() =>
                  void action({ kind: 'update', id: e.id, metadata: { hidden: !e.hidden } }, true)
                }
              >
                {e.hidden ? t('htmlLibrary.restore', 'Restore') : t('htmlLibrary.hide', 'Hide')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <div className="mt-1.5 flex items-center gap-1">
        <button
          type="button"
          onClick={() => select()}
          className="min-w-0 flex-1 truncate text-left text-xs font-medium"
          title={entryTitle(e)}
        >
          {entryTitle(e)}
        </button>
        <IconButton
          label={
            e.favorite
              ? t('htmlLibrary.unfavorite', 'Remove favorite')
              : t('htmlLibrary.favorite', 'Favorite')
          }
          onClick={() =>
            void action({
              kind: 'update',
              id: e.id,
              metadata: { favorite: !e.favorite }
            })
          }
        >
          <Star className={e.favorite ? 'fill-current' : ''} />
        </IconButton>
      </div>
      <p className="truncate text-2xs text-muted-foreground" title={e.tags.join(' · ')}>
        {sourceLabels[latest.sources[0].kind]} · {new Date(e.updatedAt).toLocaleDateString(locale)}
        {e.tags.length > 0 && ` · ${e.tags.join(' · ')}`}
      </p>
      {edit && (
        <HtmlLibraryEditDialog
          entry={e}
          open={edit}
          onClose={() => setEdit(false)}
          onSave={(metadata) => void action({ kind: 'update', id: e.id, metadata }, true)}
        />
      )}
    </article>
  )
}
