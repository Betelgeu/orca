import { FileCode2, Search, X } from 'lucide-react'
import { HtmlLibraryGalleryCard } from './HtmlLibraryGalleryCard'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import type {
  HtmlLibraryAction,
  HtmlLibrarySnapshot
} from '../../../../../shared/html-library/html-library'
import {
  galleryCards,
  type GalleryCard,
  type GalleryContext,
  type Scope
} from './html-library-gallery'
import { useHtmlLibraryView } from './html-library-view-state'
import { formatTagQuery } from '../../../../../shared/tags/tags'

export function HtmlLibraryList({
  data,
  context,
  setScope,
  workspaceLabel,
  quickLook,
  action,
  importFiles
}: {
  data: HtmlLibrarySnapshot
  context: GalleryContext
  setScope: (scope: Scope) => void
  workspaceLabel: string
  quickLook: (card: GalleryCard) => void
  action: (action: HtmlLibraryAction, undo?: boolean) => Promise<void>
  importFiles: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const query = useHtmlLibraryView((s) => s.query)
  const separated = useHtmlLibraryView((s) => s.separated)
  const update = useHtmlLibraryView((s) => s.update)
  const cards = galleryCards(data.entries, context, query, separated)
  const suggestions = [
    ...new Set(
      galleryCards(data.entries, context, '', []).flatMap((card) =>
        card.members.flatMap((entry) => entry.tags)
      )
    )
  ]
  const scopes: [Scope, string][] = [
    ['session', t('htmlLibrary.session', 'Current chat')],
    ['workspace', workspaceLabel],
    ['all', t('htmlLibrary.all', 'All')],
    ['favorites', t('htmlLibrary.favorites', 'Favorites')]
  ]
  if (context.scope === 'hidden') {
    scopes.push(['hidden', t('htmlLibrary.hidden', 'Hidden')])
  }
  return (
    <>
      <div className="space-y-2 px-3 pb-3">
        <div className="flex gap-1 overflow-x-auto">
          {scopes.map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setScope(id)}
              disabled={id === 'session' && !context.session}
              title={label}
              className={`shrink-0 rounded-full border px-1.5 py-1 text-xs disabled:opacity-40 ${context.scope === id ? 'border-border bg-accent font-medium' : 'border-transparent text-muted-foreground hover:bg-accent'}`}
              aria-pressed={context.scope === id}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2 top-2 size-3.5 text-muted-foreground" />
          <Input
            density="compact"
            inset="leadingIcon"
            adornment="clearButton"
            value={query}
            onChange={(e) => update({ query: e.target.value })}
            placeholder={t('htmlLibrary.search', 'Search reports or #tag')}
          />
          {query && (
            <Button
              variant="ghost"
              size="icon-xs"
              className="absolute right-1 top-0.5"
              aria-label={t('htmlLibrary.clearSearch', 'Clear search')}
              onClick={() => update({ query: '' })}
            >
              <X />
            </Button>
          )}
        </div>
      </div>
      <div className="@container scrollbar-sleek min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        <div className="grid grid-cols-1 gap-x-3 gap-y-4 @min-[316px]:grid-cols-2">
          {cards.map((card) => (
            <HtmlLibraryGalleryCard
              key={card.entry.id}
              card={card}
              context={context}
              quickLook={() => quickLook(card)}
              action={action}
              onTag={(tag) => update({ query: formatTagQuery(tag) })}
              suggestions={suggestions}
            />
          ))}
        </div>
        {!cards.length && (
          <div className="flex flex-col items-center justify-center gap-2 p-6 text-center text-muted-foreground">
            <FileCode2 className="size-8" />
            <p className="text-xs">
              {t(
                'htmlLibrary.empty',
                'No HTML reports in this view. Import a file or drop it here.'
              )}
            </p>
            <Button variant="outline" size="sm" onClick={importFiles}>
              {t('htmlLibrary.import', 'Import HTML')}
            </Button>
          </div>
        )}
      </div>
    </>
  )
}
