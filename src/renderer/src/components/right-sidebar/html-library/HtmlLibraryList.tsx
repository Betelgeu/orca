import { useState } from 'react'
import { FileCode2, Pin, Search, Sparkles, Star } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { useTranslate, useIntlLocale } from '@/i18n/use-translate'
import type {
  HtmlLibraryAction,
  HtmlLibrarySnapshot
} from '../../../../../shared/html-library/html-library'
import {
  entryTitle,
  htmlSourceLabels,
  IconButton,
  selectClass,
  type Scope
} from './html-library-display'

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
  select: (id: string) => void
  action: (action: HtmlLibraryAction, undo?: boolean) => Promise<void>
  importFiles: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const locale = useIntlLocale()
  const [query, setQuery] = useState('')
  const [sourceFilter, setSourceFilter] = useState('')
  const [tagFilter, setTagFilter] = useState('')
  const [groupFilter, setGroupFilter] = useState('')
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
  return (
    <>
      <div className="space-y-2 px-3 py-2">
        <div className="flex gap-0.5 rounded-md bg-muted p-0.5">
          {scopes.map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setScope(id)}
              disabled={id === 'session' && !session}
              title={label}
              className={`min-w-0 flex-auto truncate rounded-sm px-1 py-1 text-xs disabled:opacity-40 ${scope === id ? 'bg-background font-medium shadow-xs' : 'text-muted-foreground hover:text-foreground'}`}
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
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('htmlLibrary.search', 'Search reports…')}
          />
        </div>
        <div className="flex flex-wrap gap-1">
          <select
            className={selectClass}
            value={sourceFilter}
            aria-label={t('htmlLibrary.sources', 'Sources')}
            onChange={(e) => setSourceFilter(e.target.value)}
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
            onChange={(e) => setTagFilter(e.target.value)}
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
            onChange={(e) => setGroupFilter(e.target.value)}
          >
            <option value="">{t('htmlLibrary.groups', 'Groups')}</option>
            {groupOptions.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </div>
        {suggestion && (
          <details className="rounded-md border bg-muted/40 p-2.5 text-xs" open>
            <summary className="cursor-pointer font-medium">
              <Sparkles className="mr-1 inline size-3.5" />
              {t('htmlLibrary.suggestions', 'Possible duplicate')}
            </summary>
            <p className="mt-2 line-clamp-2 text-muted-foreground">
              {entryTitle(data.entries.find((e) => e.id === suggestion.first)!)} ·{' '}
              {entryTitle(data.entries.find((e) => e.id === suggestion.second)!)}
            </p>
            <p className="mt-1 text-muted-foreground">
              {suggestion.reason === 'normalized'
                ? t('htmlLibrary.sameNormalized', 'Same normalized HTML')
                : t('htmlLibrary.sameText', 'Matching title and visible text')}
            </p>
            <div className="mt-2 flex gap-1">
              <Button
                size="xs"
                variant="secondary"
                onClick={() =>
                  void action(
                    { kind: 'merge', first: suggestion.first, second: suggestion.second },
                    true
                  )
                }
              >
                {t('htmlLibrary.merge', 'Merge as versions')}
              </Button>
              <Button
                size="xs"
                variant="ghost"
                onClick={() =>
                  void action(
                    { kind: 'ignore', first: suggestion.first, second: suggestion.second },
                    true
                  )
                }
              >
                {t('htmlLibrary.ignore', 'Ignore')}
              </Button>
            </div>
          </details>
        )}
      </div>
      <div className="scrollbar-sleek flex min-h-0 flex-1 flex-col overflow-y-auto px-2 pb-2">
        <div className="px-2 py-1 text-2xs text-muted-foreground">
          {t('htmlLibrary.count', 'Reports: {{value0}}', { value0: filtered.length })}
        </div>
        {filtered.map((e) => {
          const latest = e.revisions.at(-1)!
          return (
            <div
              key={e.id}
              className="group flex items-start gap-1 rounded-md border-b border-border/50 px-1 py-2 hover:bg-accent"
            >
              <button
                type="button"
                onClick={() => select(e.id)}
                className="flex min-w-0 flex-1 items-start gap-2 rounded-sm p-1 text-left"
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                  <FileCode2 className="size-4" />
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
        })}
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
