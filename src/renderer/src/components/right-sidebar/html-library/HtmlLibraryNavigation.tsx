import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import type { HtmlEntry } from '../../../../../shared/html-library/html-library'
import { IconButton } from './html-library-display'
import { Button } from '@/components/ui/button'

export function HtmlLibraryNavigation({
  id,
  navigate,
  visibleEntries,
  labels = false
}: {
  id: string
  navigate: (id: string) => void
  visibleEntries: HtmlEntry[]
  labels?: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const index = visibleEntries.findIndex((candidate) => candidate.id === id)
  const previous = t('htmlLibrary.previous', 'Previous report')
  const next = t('htmlLibrary.next', 'Next report')
  return (
    <div className="flex shrink-0 items-center gap-1">
      {labels ? (
        <Button
          variant="ghost"
          size="xs"
          disabled={index <= 0}
          onClick={() => navigate(visibleEntries[index - 1].id)}
        >
          <ChevronLeft />
          {previous}
        </Button>
      ) : (
        <IconButton
          label={previous}
          disabled={index <= 0}
          onClick={() => navigate(visibleEntries[index - 1].id)}
        >
          <ChevronLeft />
        </IconButton>
      )}
      <span className="tabular-nums text-2xs text-muted-foreground">
        {index + 1} / {visibleEntries.length}
      </span>
      {labels ? (
        <Button
          variant="ghost"
          size="xs"
          disabled={index === -1 || index >= visibleEntries.length - 1}
          onClick={() => navigate(visibleEntries[index + 1].id)}
        >
          {next}
          <ChevronRight />
        </Button>
      ) : (
        <IconButton
          label={next}
          disabled={index === -1 || index >= visibleEntries.length - 1}
          onClick={() => navigate(visibleEntries[index + 1].id)}
        >
          <ChevronRight />
        </IconButton>
      )}
    </div>
  )
}
