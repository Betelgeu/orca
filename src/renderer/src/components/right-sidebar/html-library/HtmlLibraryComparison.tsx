import { Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import type {
  HtmlLibraryAction,
  HtmlLibrarySnapshot,
  HtmlMergeSuggestion
} from '../../../../../shared/html-library/html-library'
import { HtmlLibraryThumbnail } from './HtmlLibraryThumbnail'
import { entryTitle } from './html-library-display'

export function HtmlLibraryComparison({
  suggestion,
  data,
  quickLook,
  action
}: {
  suggestion: HtmlMergeSuggestion
  data: HtmlLibrarySnapshot
  quickLook: (id: string, ids: string[]) => void
  action: (action: HtmlLibraryAction, undo?: boolean) => Promise<void>
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <details className="rounded-xl border bg-muted/40 p-2.5 text-xs" open>
      <summary className="cursor-pointer font-medium">
        <Sparkles className="mr-1 inline size-3.5" />
        {t('htmlLibrary.suggestions', 'Possible duplicate')}
      </summary>
      <div className="mt-2 flex flex-col gap-3 @min-[650px]:flex-row @min-[650px]:items-center">
        <div className="grid grid-cols-2 gap-2 @min-[650px]:w-72 @min-[650px]:shrink-0">
          {[suggestion.first, suggestion.second].map((id) => {
            const entry = data.entries.find((e) => e.id === id)!
            return (
              <button
                key={id}
                type="button"
                className="min-w-0 text-left"
                onClick={() => quickLook(id, [suggestion.first, suggestion.second])}
              >
                <HtmlLibraryThumbnail
                  key={entry.revisions.at(-1)!.hash}
                  hash={entry.revisions.at(-1)!.hash}
                />
                <span className="mt-1 block truncate text-muted-foreground">
                  {entryTitle(entry)}
                </span>
              </button>
            )
          })}
        </div>
        <div className="min-w-0 flex-1">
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
        </div>
      </div>
    </details>
  )
}
