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
import { revisionCategory } from '../../../../../shared/html-library/html-library'
import {
  deliveryAnchor,
  entryTitle,
  preferredSource,
  type GalleryCard,
  type GalleryContext
} from './html-library-gallery'
import {
  artifactCategoryLabel,
  artifactIcons,
  downloadLibraryEntry,
  goToLibrarySourceChat,
  htmlSourceLabels,
  IconButton
} from './html-library-display'
import { HtmlLibraryEditDialog } from './HtmlLibraryEditDialog'
import { useHtmlLibraryView } from './html-library-view-state'

export function HtmlLibraryGalleryCard({
  card,
  context,
  quickLook,
  action
}: {
  card: GalleryCard
  context: GalleryContext
  quickLook: () => void
  action: (action: HtmlLibraryAction, undo?: boolean) => Promise<void>
}): React.JSX.Element {
  const t = useTranslate()
  const locale = useIntlLocale()
  const [edit, setEdit] = useState(false)
  const e = card.entry
  const latest = e.revisions.at(-1)!
  const source = preferredSource(latest, context)
  const reportError = () =>
    toast.error(t('htmlLibrary.error', 'Could not complete the operation. Try again.'))
  const title = entryTitle(e)
  const category = revisionCategory(latest)
  const Icon = artifactIcons[category]
  const jumpLabel = deliveryAnchor(source)
    ? t('htmlLibrary.goToChat', 'Go to delivery chat')
    : t('htmlLibrary.openChat', 'Open source chat')
  return (
    <article className="group min-w-0 rounded-lg border px-3 py-2 hover:bg-muted/30">
      <button
        type="button"
        aria-label={title}
        onClick={quickLook}
        className="flex w-full items-center gap-2 text-left text-xs font-medium focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Icon className="size-4 shrink-0 text-muted-foreground" />
        <span className="min-w-0 truncate" title={title}>
          {title}
        </span>
      </button>
      <p className="mt-1 truncate pl-6 text-2xs text-muted-foreground">
        {artifactCategoryLabel(category, t)} ·{' '}
        {source.sessionName ?? htmlSourceLabels(t)[source.kind]} ·{' '}
        {new Date(e.updatedAt).toLocaleDateString(locale)}
      </p>
      <div className="mt-1 flex items-center gap-0.5 pl-5">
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
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-xs" aria-label={t('htmlLibrary.more', 'More')}>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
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
            <DropdownMenuItem onSelect={quickLook}>
              {t('htmlLibrary.versionsSources', 'Versions and sources')}
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => void window.api.htmlLibrary?.reveal(latest.hash).catch(reportError)}
            >
              {t('htmlLibrary.reveal', 'Reveal archived file')}
            </DropdownMenuItem>
            {card.foldKey && (
              <DropdownMenuItem onSelect={() => toggleLibraryFold(card)}>
                {card.separated
                  ? t('htmlLibrary.restoreFold', 'Fold same-name artifacts')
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
              onSelect={() => void navigator.clipboard.writeText(source.path).catch(reportError)}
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
        {card.members.length + e.revisions.length > 2 && (
          <span className="ml-auto text-2xs text-muted-foreground">
            {t('htmlLibrary.versions', 'Versions')} ·{' '}
            {card.members.reduce((sum, member) => sum + member.revisions.length, 0)}
          </span>
        )}
      </div>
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
