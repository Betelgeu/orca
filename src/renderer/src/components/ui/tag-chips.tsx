import { formatTagQuery } from '../../../../shared/tags/tags'

export function TagChips({
  tags,
  limit = 2,
  onTag
}: {
  tags?: readonly string[]
  limit?: number
  onTag?: (tag: string) => void
}): React.JSX.Element | null {
  if (!tags?.length) {
    return null
  }
  return (
    <span className="flex min-w-0 max-w-36 items-center gap-1 overflow-hidden text-2xs text-muted-foreground">
      {tags.slice(0, limit).map((tag) =>
        onTag ? (
          <button
            key={tag}
            type="button"
            className="min-w-0 truncate rounded-full bg-muted px-1.5 hover:bg-accent focus-visible:ring-1 focus-visible:ring-ring"
            title={formatTagQuery(tag)}
            onClick={(event) => {
              event.stopPropagation()
              onTag(tag)
            }}
          >
            #{tag}
          </button>
        ) : (
          <span
            key={tag}
            className="min-w-0 truncate rounded-full bg-muted px-1.5"
            title={formatTagQuery(tag)}
          >
            #{tag}
          </span>
        )
      )}
      {tags.length > limit && (
        <span className="shrink-0" title={tags.slice(limit).map(formatTagQuery).join(' ')}>
          +{tags.length - limit}
        </span>
      )}
    </span>
  )
}
