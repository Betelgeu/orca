import { CheckCircle2, Circle, FileCode2, Pin, Search, Star } from 'lucide-react'
import { HtmlLibraryGalleryCard } from './HtmlLibraryGalleryCard'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { useTranslate, useIntlLocale } from '@/i18n/use-translate'
import type {
  HtmlLibraryAction,
  HtmlEntry,
  HtmlLibrarySnapshot
} from '../../../../../shared/html-library/html-library'
import {
  entryTitle,
  htmlSourceLabels,
  IconButton,
  selectClass,
  type Scope
} from './html-library-display'
import { HtmlLibraryComparison } from './HtmlLibraryComparison'
import { useHtmlLibraryView } from './html-library-view-state'
import { useShallow } from 'zustand/react/shallow'

export function HtmlLibraryList({
  data,
  scope,
  setScope,
  session,
  workspace,
  groupSessions,
  groupWorkspaces,
  workspaceLabel,
  select,
  quickLook,
  openWide,
  action,
  importFiles
}: {
  data: HtmlLibrarySnapshot
  scope: Scope
  setScope: (scope: Scope) => void
  session?: string
  workspace: string | null
  groupSessions: ReadonlySet<string>
  groupWorkspaces: ReadonlySet<string>
  workspaceLabel: string
  select: (id: string, ids: string[]) => void
  quickLook: (id: string, ids: string[]) => void
  openWide: (entry: HtmlEntry) => void
  action: (action: HtmlLibraryAction, undo?: boolean) => Promise<void>
  importFiles: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const locale = useIntlLocale()
  const {
    query,
    sourceFilter,
    tagFilter,
    groupFilter,
    gallery,
    update,
    selectionMode,
    selectedIds
  } = useHtmlLibraryView(
    useShallow((state) => ({
      query: state.query,
      sourceFilter: state.sourceFilter,
      tagFilter: state.tagFilter,
      groupFilter: state.groupFilter,
      gallery: state.gallery,
      update: state.update,
      selectionMode: state.selectionMode,
      selectedIds: state.selectedIds
    }))
  )
  const filtered = data.entries
    .filter((e) => {
      if (scope === 'hidden' ? !e.hidden : e.hidden) {
        return false
      }
      const sources = e.revisions.flatMap((r) => r.sources)
      if (scope === 'session' && !sources.some((s) => session && s.sessionId === session)) {
        return false
      }
      if (
        scope === 'workspace' &&
        !sources.some(
          (s) =>
            s.workspaceId === workspace ||
            (s.workspaceId && groupWorkspaces.has(s.workspaceId)) ||
            (s.sessionId && groupSessions.has(s.sessionId))
        )
      ) {
        return false
      }
      if (scope === 'favorites' && !e.favorite) {
        return false
      }
      if (sourceFilter && !sources.some((s) => s.kind === sourceFilter)) {
        return false
      }
      if (tagFilter && !e.tags.includes(tagFilter)) {
        return false
      }
      if (groupFilter && e.group !== groupFilter) {
        return false
      }
      return [
        entryTitle(e),
        e.summary ?? e.revisions.at(-1)?.suggestedSummary ?? e.revisions.at(-1)?.summary,
        e.group,
        ...e.tags,
        ...sources.map((s) => s.path)
      ].some((value) => value?.toLowerCase().includes(query.toLowerCase()))
    })
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt)
  const sourceLabels = htmlSourceLabels(t)
  const scopes: [Scope, string][] = [
    ['session', t('htmlLibrary.session', 'Current chat')],
    ['workspace', workspaceLabel],
    ['all', t('htmlLibrary.all', 'All')],
    ['favorites', t('htmlLibrary.favorites', 'Favorites')]
  ]
  const suggestion = data.suggestions.find((s) =>
    filtered.some((e) => e.id === s.first || e.id === s.second)
  )
  const tagOptions = [...new Set(data.entries.flatMap((e) => e.tags))]
  const groupOptions = [...new Set(data.entries.map((e) => e.group).filter(Boolean))]
  const ids = filtered.map((entry) => entry.id)
  const checked = selectedIds.filter((id) => ids.includes(id))
  const selectOrToggle = (id: string): void => {
    if (!selectionMode) {
      select(id, ids)
    } else {
      update({
        selectedIds: selectedIds.includes(id)
          ? selectedIds.filter((value) => value !== id)
          : [...selectedIds, id]
      })
    }
  }
  return (
    <>
      <div className="space-y-2 px-3 py-2">
        <div className="flex flex-wrap gap-1">
          {scopes.map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setScope(id)}
              disabled={id === 'session' && !session}
              title={label}
              className={`min-w-0 truncate rounded-full border px-1.5 py-1 text-xs disabled:opacity-40 ${scope === id ? 'border-border bg-accent font-medium' : 'border-transparent text-muted-foreground hover:bg-accent'}`}
              aria-pressed={scope === id}
            >
              {label}
            </button>
          ))}
        </div>
        {scope === 'hidden' && (
          <div className="text-xs font-medium text-muted-foreground">
            {t('htmlLibrary.hidden', 'Hidden')}
          </div>
        )}
        <div className="relative">
          <Search className="pointer-events-none absolute left-2 top-2 size-3.5 text-muted-foreground" />
          <Input
            density="compact"
            inset="leadingIcon"
            value={query}
            onChange={(e) => update({ query: e.target.value })}
            placeholder={t('htmlLibrary.search', 'Search reports…')}
          />
        </div>
        <div className="flex flex-wrap gap-1">
          <select
            className={selectClass}
            value={sourceFilter}
            aria-label={t('htmlLibrary.sources', 'Sources')}
            onChange={(e) => update({ sourceFilter: e.target.value })}
          >
            <option value="">{t('htmlLibrary.sources', 'Sources')}</option>
            {Object.entries(sourceLabels).map(([kind, label]) => (
              <option key={kind} value={kind}>
                {label}
              </option>
            ))}
          </select>
          <select
            className={selectClass}
            value={tagFilter}
            aria-label={t('htmlLibrary.tags', 'Tags')}
            onChange={(e) => update({ tagFilter: e.target.value })}
          >
            <option value="">{t('htmlLibrary.tags', 'Tags')}</option>
            {tagOptions.map((tag) => (
              <option key={tag}>{tag}</option>
            ))}
          </select>
          <select
            className={selectClass}
            value={groupFilter}
            aria-label={t('htmlLibrary.groups', 'Groups')}
            onChange={(e) => update({ groupFilter: e.target.value })}
          >
            <option value="">{t('htmlLibrary.groups', 'Groups')}</option>
            {groupOptions.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="@container scrollbar-sleek min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        {suggestion && (
          <HtmlLibraryComparison
            suggestion={suggestion}
            data={data}
            quickLook={quickLook}
            action={action}
          />
        )}
        <div className="flex flex-wrap items-center gap-1 py-1 text-2xs text-muted-foreground">
          <span className="flex-1">
            {t('htmlLibrary.count', 'Reports: {{value0}}', { value0: filtered.length })}
          </span>
          <Button
            variant="ghost"
            size="xs"
            onClick={() => update({ selectionMode: !selectionMode, selectedIds: [] })}
          >
            {selectionMode
              ? t('htmlLibrary.cancelSelection', 'Cancel selection')
              : t('htmlLibrary.selectReports', 'Select')}
          </Button>
          {selectionMode && (
            <>
              <Button variant="ghost" size="xs" onClick={() => update({ selectedIds: ids })}>
                {t('htmlLibrary.selectAll', 'Select all')}
              </Button>
              <span>
                {t('htmlLibrary.selectedCount', '{{value0}} selected', { value0: checked.length })}
              </span>
              <IconButton
                label={t('htmlLibrary.favorite', 'Favorite')}
                disabled={!checked.length}
                onClick={() => {
                  void action(
                    { kind: 'updateMany', ids: checked, metadata: { favorite: true } },
                    true
                  )
                  update({ selectedIds: [], selectionMode: false })
                }}
              >
                <Star />
              </IconButton>
              <IconButton
                label={t('htmlLibrary.pin', 'Pin')}
                disabled={!checked.length}
                onClick={() => {
                  void action(
                    { kind: 'updateMany', ids: checked, metadata: { pinned: true } },
                    true
                  )
                  update({ selectedIds: [], selectionMode: false })
                }}
              >
                <Pin />
              </IconButton>
              <Button
                variant="ghost"
                size="xs"
                disabled={!checked.length}
                onClick={() => {
                  void action(
                    { kind: 'updateMany', ids: checked, metadata: { hidden: scope !== 'hidden' } },
                    true
                  )
                  update({ selectedIds: [], selectionMode: false })
                }}
              >
                {scope === 'hidden'
                  ? t('htmlLibrary.restore', 'Restore')
                  : t('htmlLibrary.hide', 'Hide')}
              </Button>
            </>
          )}
        </div>
        {gallery ? (
          <div className="grid grid-cols-1 gap-x-3 gap-y-4 @min-[316px]:grid-cols-2 @min-[656px]:grid-cols-3 @min-[960px]:grid-cols-4">
            {filtered.map((entry) => (
              <HtmlLibraryGalleryCard
                key={entry.id}
                entry={entry}
                select={() => selectOrToggle(entry.id)}
                isSelected={selectionMode ? checked.includes(entry.id) : undefined}
                quickLook={() => quickLook(entry.id, ids)}
                openWide={() => openWide(entry)}
                action={action}
              />
            ))}
          </div>
        ) : (
          filtered.map((e) => {
            const latest = e.revisions.at(-1)!
            return (
              <div
                key={e.id}
                className="group flex items-start gap-1 rounded-md border-b border-border/50 px-1 py-2 hover:bg-accent"
              >
                <button
                  type="button"
                  onClick={() => selectOrToggle(e.id)}
                  aria-pressed={selectionMode ? checked.includes(e.id) : undefined}
                  className="flex min-w-0 flex-1 items-start gap-2 rounded-sm p-1 text-left"
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                    {selectionMode ? (
                      checked.includes(e.id) ? (
                        <CheckCircle2 className="size-4" />
                      ) : (
                        <Circle className="size-4" />
                      )
                    ) : (
                      <FileCode2 className="size-4" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1">
                      <span className="min-w-0 flex-1 truncate font-medium">{entryTitle(e)}</span>
                      <span className="rounded-full bg-muted px-1.5 text-2xs text-muted-foreground">
                        v{e.revisions.length}
                      </span>
                      {e.pinned && <Pin className="size-3 shrink-0 text-muted-foreground" />}
                    </span>
                    <span className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                      {e.summary ?? latest.suggestedSummary ?? latest.summary}
                    </span>
                    <span className="mt-1.5 flex flex-wrap items-center gap-1 text-2xs text-muted-foreground">
                      <span className="rounded-full border px-1.5">
                        {latest.sources[0].kind === 'attachment' && latest.sources[0].botId
                          ? t('htmlLibrary.botAttachment', 'Bot attachment')
                          : sourceLabels[latest.sources[0].kind]}
                      </span>
                      {e.tags.map((tag) => (
                        <span key={tag} className="rounded-full bg-muted px-1.5">
                          {tag}
                        </span>
                      ))}
                      <span>{new Date(e.updatedAt).toLocaleDateString(locale)}</span>
                    </span>
                  </span>
                </button>
                <IconButton
                  label={
                    e.favorite
                      ? t('htmlLibrary.unfavorite', 'Remove favorite')
                      : t('htmlLibrary.favorite', 'Favorite')
                  }
                  onClick={() =>
                    void action({ kind: 'update', id: e.id, metadata: { favorite: !e.favorite } })
                  }
                >
                  <Star className={e.favorite ? 'fill-current' : ''} />
                </IconButton>
              </div>
            )
          })
        )}
        {filtered.length === 0 && (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center text-muted-foreground">
            <FileCode2 className="size-8" />
            <p className="text-xs">
              {t(
                'htmlLibrary.empty',
                'No HTML reports in this view. Import a file or drop it here.'
              )}
            </p>
            <Button variant="outline" size="sm" onClick={() => importFiles()}>
              {t('htmlLibrary.import', 'Import HTML')}
            </Button>
          </div>
        )}
      </div>
    </>
  )
}
