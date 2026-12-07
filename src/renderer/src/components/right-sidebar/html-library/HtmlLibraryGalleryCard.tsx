import { useState } from 'react'
import { Download, MessageSquare, MoreHorizontal } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { useTranslate, useIntlLocale } from '@/i18n/use-translate'
import type { HtmlLibraryAction } from '../../../../../shared/html-library/html-library'
import {
  deliveryAnchor,
  entryTitle,
  preferredSource,
  type GalleryCard,
  type GalleryContext
} from './html-library-gallery'
import { downloadLibraryEntry, goToLibrarySourceChat, IconButton } from './html-library-display'
import { HtmlLibraryThumbnail } from './HtmlLibraryThumbnail'
import { HtmlLibraryEditDialog } from './HtmlLibraryEditDialog'
import { useHtmlLibraryView } from './html-library-view-state'
import { TagChips } from '@/components/ui/tag-chips'
import { TagEditorPopover } from '@/components/ui/tag-editor'
import { Popover, PopoverAnchor } from '@/components/ui/popover'

export function HtmlLibraryGalleryCard({
  card,
  context,
  quickLook,
  action,
  onTag,
  suggestions
}: {
  card: GalleryCard
  context: GalleryContext
  quickLook: () => void
  action: (action: HtmlLibraryAction, undo?: boolean) => Promise<void>
  onTag: (tag: string) => void
  suggestions?: string[]
}): React.JSX.Element {
  const t = useTranslate()
  const locale = useIntlLocale()
  const [edit, setEdit] = useState(false)
  const [editTags, setEditTags] = useState(false)
  const e = card.entry
  const latest = e.revisions.at(-1)!
  const source = preferredSource(latest, context)
  const reportError = () =>
    toast.error(t('htmlLibrary.error', 'Could not complete the operation. Try again.'))
  const title = entryTitle(e)
  const jumpLabel = deliveryAnchor(source)
    ? t('htmlLibrary.goToChat', 'Go to delivery chat')
    : t('htmlLibrary.openChat', 'Open source chat')
  return (
    <article className="group min-w-0">
      <div className="relative">
        <button
          type="button"
          aria-label={title}
          onClick={quickLook}
          className="block w-full overflow-hidden rounded-xl focus-visible:ring-2 focus-visible:ring-ring"
        >
          <HtmlLibraryThumbnail key={latest.hash} hash={latest.hash} />
        </button>
        {(card.members.length > 1 || e.revisions.length > 1) && (
          <span className="pointer-events-none absolute right-2 top-2 rounded-full border bg-background/90 px-2 py-0.5 text-2xs backdrop-blur">
            {card.members.length > 1
              ? t('htmlLibrary.sameNameCount', '{{value0}} same name', {
                  value0: card.members.length
                })
              : `v${e.revisions.length}`}
          </span>
        )}
        <div className="absolute bottom-2 right-2 flex items-center gap-0.5 rounded-full border bg-background/90 p-0.5 backdrop-blur transition-opacity motion-reduce:transition-none [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-within:opacity-100">
          <IconButton
            label={t('htmlLibrary.download', 'Download')}
            onClick={() => downloadLibraryEntry(e.id, latest.hash, t, reportError)}
          >
            <Download />
          </IconButton>
          <IconButton
            label={jumpLabel}
            disabled={!source.sessionId || !source.workspaceId}
            onClick={() => goToLibrarySourceChat(source, reportError)}
          >
            <MessageSquare />
          </IconButton>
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
                <DropdownMenuItem
                  onSelect={() =>
                    void action({ kind: 'update', id: e.id, metadata: { favorite: !e.favorite } })
                  }
                >
                  {e.favorite
                    ? t('htmlLibrary.unfavorite', 'Remove favorite')
                    : t('htmlLibrary.favorite', 'Favorite')}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() =>
                    void action({ kind: 'update', id: e.id, metadata: { pinned: !e.pinned } })
                  }
                >
                  {e.pinned ? t('htmlLibrary.unpin', 'Unpin') : t('htmlLibrary.pin', 'Pin')}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setEdit(true)}>
                  {t('htmlLibrary.edit', 'Edit details')}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setEditTags(true)}>
                  {t('htmlLibrary.tags', 'Tags')}…
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={quickLook}>
                  {t('htmlLibrary.versionsSources', 'Versions and sources')}
                </DropdownMenuItem>
                {card.foldKey && (
                  <DropdownMenuItem onSelect={() => toggleLibraryFold(card)}>
                    {card.separated
                      ? t('htmlLibrary.restoreFold', 'Fold same-name reports')
                      : t('htmlLibrary.separateFold', 'Show separately')}
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem
                  onSelect={() =>
                    void window.api.htmlLibrary
                      ?.openSource(e.id, latest.hash, latest.sources.indexOf(source))
                      .catch(reportError)
                  }
                >
                  {t('htmlLibrary.openSource', 'Open source file')}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() =>
                    void navigator.clipboard.writeText(source.path).catch(reportError)
                  }
                >
                  {t('htmlLibrary.copyPath', 'Copy source path')}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() =>
                    void action({ kind: 'update', id: e.id, metadata: { hidden: !e.hidden } }, true)
                  }
                >
                  {e.hidden ? t('htmlLibrary.restore', 'Restore') : t('htmlLibrary.hide', 'Hide')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <TagEditorPopover
              tags={e.tags}
              suggestions={suggestions}
              onChange={(delta) => action({ kind: 'tags', id: e.id, delta }, false)}
            />
          </Popover>
        </div>
      </div>
      <button
        type="button"
        onClick={quickLook}
        className="mt-1.5 line-clamp-2 w-full text-left text-xs font-medium"
        title={title}
      >
        {title}
      </button>
      {e.tags.length ? (
        <div className="mt-1">
          <TagChips tags={e.tags} onTag={onTag} />
        </div>
      ) : (
        <p className="mt-1 text-2xs text-muted-foreground">
          {new Date(e.updatedAt).toLocaleDateString(locale)}
        </p>
      )}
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

export function toggleLibraryFold(card: GalleryCard): void {
  if (!card.foldKey) {
    return
  }
  const { separated, update } = useHtmlLibraryView.getState()
  update({
    separated: separated.includes(card.foldKey)
      ? separated.filter((key) => key !== card.foldKey)
      : [...separated, card.foldKey]
  })
}
