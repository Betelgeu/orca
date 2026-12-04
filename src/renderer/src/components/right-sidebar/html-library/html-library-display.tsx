import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { HtmlEntry, HtmlSourceKind } from '../../../../../shared/html-library/html-library'
import type { Translate } from '@/i18n/use-translate'

export type Scope = 'session' | 'workspace' | 'all' | 'favorites' | 'hidden'
export const selectClass =
  'h-7 min-w-0 max-w-full rounded-md border border-input bg-background px-1.5 text-xs'
export const entryTitle = (entry: HtmlEntry): string =>
  entry.title ?? entry.revisions.at(-1)?.suggestedTitle ?? entry.revisions.at(-1)?.title ?? ''
export function IconButton({
  label,
  children,
  onClick,
  disabled
}: {
  label: string
  children: React.ReactNode
  onClick: () => void
  disabled?: boolean
}): React.JSX.Element {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={label}
          onClick={onClick}
          disabled={disabled}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}
export function htmlSourceLabels(t: Translate): Record<HtmlSourceKind, string> {
  return {
    visual: t('htmlLibrary.visual', 'Visual'),
    attachment: t('htmlLibrary.attachment', 'Chat attachment'),
    session: t('htmlLibrary.file', 'Session file'),
    manual: t('htmlLibrary.manual', 'Imported'),
    directory: t('htmlLibrary.directory', 'Watched folder')
  }
}
