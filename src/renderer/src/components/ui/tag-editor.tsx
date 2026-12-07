import { useState } from 'react'
import { X } from 'lucide-react'
import { Input } from './input'
import { Button } from './button'
import { PopoverContent } from './popover'
import { normalizeTag, tagKey, type TagDelta } from '../../../../shared/tags/tags'
import { useTranslate } from '@/i18n/use-translate'

const NO_SUGGESTIONS: string[] = []

export function TagEditorPopover(props: React.ComponentProps<typeof TagEditor>): React.JSX.Element {
  const t = useTranslate()
  return (
    <PopoverContent
      align="end"
      className="w-64"
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <div className="p-3">
        <p className="mb-2 text-xs font-medium">{t('htmlLibrary.tags', 'Tags')}</p>
        <TagEditor {...props} />
      </div>
    </PopoverContent>
  )
}

export function TagEditor({
  tags,
  suggestions = NO_SUGGESTIONS,
  onChange
}: {
  tags: string[]
  suggestions?: string[]
  onChange: (delta: TagDelta) => Promise<unknown>
}): React.JSX.Element {
  const t = useTranslate()
  const [value, setValue] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const change = async (delta: TagDelta): Promise<void> => {
    setBusy(true)
    setError(false)
    try {
      await onChange(delta)
      setValue('')
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1">
        {tags.map((tag) => (
          <Button
            type="button"
            key={tag}
            variant="secondary-pill"
            size="pill"
            disabled={busy}
            onClick={() => void change({ operation: 'remove', tags: [tag] })}
          >
            {tag}
            <X className="size-3" />
          </Button>
        ))}
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          try {
            void change({ operation: 'add', tags: [normalizeTag(value)] })
          } catch {
            setError(true)
          }
        }}
      >
        <Input
          value={value}
          onChange={(event) => setValue(event.target.value)}
          disabled={busy}
          aria-invalid={error}
          placeholder={t('htmlLibrary.tags', 'Tags')}
        />
      </form>
      {suggestions
        .filter(
          (tag) =>
            !tags.some((current) => tagKey(current) === tagKey(tag)) &&
            tagKey(tag).includes(tagKey(value))
        )
        .slice(0, 5)
        .map((tag) => (
          <Button
            type="button"
            key={tag}
            variant="ghost"
            size="sm"
            disabled={busy}
            onClick={() => void change({ operation: 'add', tags: [tag] })}
          >
            #{tag}
          </Button>
        ))}
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {t('htmlLibrary.tagError', 'Could not update tags (2–20 characters, up to 10 tags).')}
        </p>
      )}
    </div>
  )
}
