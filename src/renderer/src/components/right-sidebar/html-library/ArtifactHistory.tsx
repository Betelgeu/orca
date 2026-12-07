import { useMemo, useState, useRef } from 'react'
import { Search, Package } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useTranslate, useIntlLocale } from '@/i18n/use-translate'
import {
  revisionCategory,
  type ArtifactCategory,
  type HtmlLibraryAction,
  type HtmlLibrarySnapshot
} from '../../../../../shared/html-library/html-library'
import {
  galleryCards,
  type GalleryCard,
  type GalleryContext,
  type Scope
} from './html-library-gallery'
import { artifactCategoryLabel, selectClass } from './html-library-display'
import { artifactHistoryGroups, type HistoryGroup } from './artifact-history-groups'
import { HtmlLibraryGalleryCard } from './HtmlLibraryGalleryCard'

const PAGE_SIZE = 24
const categories = ['all', 'html', 'image', 'document', 'other'] as const

export function ArtifactHistory({
  data,
  context,
  setScope,
  workspaceLabel,
  quickLook,
  action
}: {
  data: HtmlLibrarySnapshot
  context: GalleryContext
  setScope: (scope: Scope) => void
  workspaceLabel: string
  quickLook: (card: GalleryCard) => void
  action: (action: HtmlLibraryAction, undo?: boolean) => Promise<void>
}): React.JSX.Element {
  const t = useTranslate()
  const locale = useIntlLocale()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<ArtifactCategory | 'all'>('all')
  const [limits, setLimits] = useState<Record<string, number>>({})
  const anchors = useRef(new Map<string, HTMLElement>())
  const groups = useMemo(
    () =>
      artifactHistoryGroups(
        galleryCards(
          data.entries.filter(
            (entry) => category === 'all' || revisionCategory(entry.revisions.at(-1)!) === category
          ),
          context,
          query,
          []
        )
      ),
    [data.entries, context, query, category]
  )
  const bucketLabel = (group: HistoryGroup): string => {
    switch (group.bucket) {
      case 'today':
        return t('htmlLibrary.today', 'Today')
      case 'yesterday':
        return t('htmlLibrary.yesterday', 'Yesterday')
      case 'week':
        return t('htmlLibrary.thisWeek', 'This week')
      case 'month':
        return t('htmlLibrary.thisMonth', 'This month')
      default:
        return new Date(group.date).toLocaleDateString(locale, { year: 'numeric', month: 'long' })
    }
  }
  const dayLabel = (group: HistoryGroup): string =>
    new Date(group.date).toLocaleDateString(locale, {
      month: 'long',
      day: 'numeric',
      weekday: 'short'
    })
  const counts = new Map<string, number>()
  for (const group of groups) {
    counts.set(group.bucket, (counts.get(group.bucket) ?? 0) + group.cards.length)
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col border-t">
      <div className="flex flex-wrap items-center gap-3 border-b px-5 py-3">
        <div className="relative min-w-40 flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-2 top-2 size-4 text-muted-foreground" />
          <Input
            density="compact"
            inset="leadingIcon"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('htmlLibrary.search', 'Search artifacts by name, type, or source')}
          />
        </div>
        <div className="flex flex-wrap gap-1">
          {categories.map((type) => (
            <Button
              key={type}
              size="xs"
              variant={category === type ? 'secondary' : 'ghost'}
              aria-pressed={category === type}
              onClick={() => setCategory(type)}
            >
              {type === 'all' ? t('htmlLibrary.all', 'All') : artifactCategoryLabel(type, t)}
            </Button>
          ))}
        </div>
        <select
          className={selectClass}
          value={context.scope}
          aria-label={t('htmlLibrary.scope', 'Scope')}
          onChange={(event) => {
            const value = event.target.value
            if (
              value === 'all' ||
              value === 'workspace' ||
              value === 'favorites' ||
              value === 'hidden'
            ) {
              setScope(value)
            }
          }}
        >
          <option value="all">{t('htmlLibrary.all', 'All')}</option>
          <option value="workspace">{workspaceLabel}</option>
          <option value="favorites">{t('htmlLibrary.favorites', 'Favorites')}</option>
          {context.scope === 'hidden' && (
            <option value="hidden">{t('htmlLibrary.hidden', 'Hidden')}</option>
          )}
        </select>
      </div>
      <div className="flex min-h-0 flex-1">
        <nav
          aria-label={t('htmlLibrary.timeIndex', 'Time index')}
          className="scrollbar-sleek w-40 shrink-0 overflow-y-auto border-r px-3 py-4"
        >
          <h2 className="mb-3 px-2 text-xs font-medium">
            {t('htmlLibrary.timeIndex', 'Time index')}
          </h2>
          {groups.map((group, index) => (
            <div key={group.key}>
              {groups[index - 1]?.bucket !== group.bucket && (
                <button
                  type="button"
                  onClick={() => anchors.current.get(group.key)?.scrollIntoView({ block: 'start' })}
                  className="flex w-full justify-between rounded-md px-2 py-1.5 text-left text-xs font-medium hover:bg-accent"
                >
                  <span>{bucketLabel(group)}</span>
                  <span className="text-muted-foreground">{counts.get(group.bucket)}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => anchors.current.get(group.key)?.scrollIntoView({ block: 'start' })}
                className="flex w-full justify-between gap-1 rounded-md px-2 py-1.5 pl-4 text-left text-2xs text-muted-foreground hover:bg-accent"
              >
                <span>{dayLabel(group)}</span>
                <span>{group.cards.length}</span>
              </button>
            </div>
          ))}
        </nav>
        <div className="@container scrollbar-sleek min-w-0 flex-1 overflow-y-auto p-5">
          {groups.map((group, index) => (
            <section
              key={group.key}
              ref={(node) => {
                if (node) {
                  anchors.current.set(group.key, node)
                } else {
                  anchors.current.delete(group.key)
                }
              }}
              className="mb-5"
            >
              {groups[index - 1]?.bucket !== group.bucket && (
                <h2 className="mb-3 text-base font-semibold">{bucketLabel(group)}</h2>
              )}
              <h3 className="mb-2 text-xs font-medium text-muted-foreground">
                {dayLabel(group)} · {group.cards.length}
              </h3>
              <div className="grid gap-2 @min-[520px]:grid-cols-2 @min-[800px]:grid-cols-3">
                {group.cards.slice(0, limits[group.key] ?? PAGE_SIZE).map((card) => (
                  <HtmlLibraryGalleryCard
                    key={card.entry.id}
                    card={card}
                    context={context}
                    quickLook={() => quickLook(card)}
                    action={action}
                  />
                ))}
              </div>
              {group.cards.length > (limits[group.key] ?? PAGE_SIZE) && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    setLimits((previous) => ({
                      ...previous,
                      [group.key]: (previous[group.key] ?? PAGE_SIZE) + PAGE_SIZE
                    }))
                  }
                >
                  {t('htmlLibrary.loadMore', 'Show more')}
                </Button>
              )}
            </section>
          ))}
          {!groups.length && (
            <div className="flex flex-col items-center justify-center gap-2 p-8 text-center text-muted-foreground">
              <Package className="size-8" />
              <p className="text-sm">{t('htmlLibrary.noHistory', 'No matching artifacts')}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
