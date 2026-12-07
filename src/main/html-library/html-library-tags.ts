import type { HtmlEntry } from '../../shared/html-library/html-library'
import { applyTagDelta, normalizeTags } from '../../shared/tags/tags'

export function validTags(tags: string[]): string[] {
  return normalizeTags(
    tags.flatMap((tag) => {
      try {
        return normalizeTags([tag])
      } catch {
        return []
      }
    })
  )
}

export function inheritHtmlTags(target: HtmlEntry, tags: string[]): void {
  if (!target.tagsEdited) {
    const available = Math.max(
      0,
      3 - (target.tagSources ?? []).filter((tag) => tag.source === 'inherited').length
    )
    Object.assign(
      target,
      applyTagDelta(
        target,
        { operation: 'add', tags: validTags(tags).slice(0, available) },
        'inherited'
      )
    )
  }
}
