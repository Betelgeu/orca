import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { useTranslate } from '@/i18n/use-translate'
import type { HtmlEntry, HtmlMetadata } from '../../../../../shared/html-library/html-library'

export function HtmlLibraryEditDialog({
  entry,
  open,
  onClose,
  onSave
}: {
  entry: HtmlEntry
  open: boolean
  onClose: () => void
  onSave: (metadata: Partial<HtmlMetadata>) => void
}): React.JSX.Element {
  const t = useTranslate()
  const [title, setTitle] = useState(
    entry.title ?? entry.revisions.at(-1)?.suggestedTitle ?? entry.revisions.at(-1)?.title ?? ''
  )
  const [summary, setSummary] = useState(
    entry.summary ??
      entry.revisions.at(-1)?.suggestedSummary ??
      entry.revisions.at(-1)?.summary ??
      ''
  )
  const [tags, setTags] = useState(entry.tags.join(', '))
  const [group, setGroup] = useState(entry.group)
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!value) {
          onClose()
        }
      }}
    >
      <DialogContent aria-describedby={undefined}>
        <DialogTitle>{t('htmlLibrary.edit', 'Edit details')}</DialogTitle>
        <label className="space-y-1 text-xs">
          {t('htmlLibrary.name', 'Title')}
          <Input value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label className="space-y-1 text-xs">
          {t('htmlLibrary.summary', 'Summary')}
          <Textarea value={summary} onChange={(e) => setSummary(e.target.value)} />
        </label>
        <label className="space-y-1 text-xs">
          {t('htmlLibrary.tags', 'Tags')}
          <Input value={tags} onChange={(e) => setTags(e.target.value)} />
        </label>
        <label className="space-y-1 text-xs">
          {t('htmlLibrary.groups', 'Groups')}
          <Input value={group} onChange={(e) => setGroup(e.target.value)} />
        </label>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            {t('htmlLibrary.cancel', 'Cancel')}
          </Button>
          <Button
            onClick={() => {
              onSave({
                title,
                summary,
                tags: tags
                  .split(/[,，]/)
                  .map((tag) => tag.trim())
                  .filter(Boolean),
                group
              })
              onClose()
            }}
          >
            {t('htmlLibrary.save', 'Save')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
