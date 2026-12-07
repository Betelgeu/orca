export const MAX_TAGS = 10
export type TagSource = 'manual' | 'bot' | 'inherited' | 'ai'
export type TagMetadata = {
  tags?: string[]
  tagSources?: { tag: string; source: TagSource }[]
  suppressedTags?: string[]
}
export type TagDelta = { operation: 'add' | 'remove'; tags: string[] }
export type TagTarget = { kind: 'session' | 'item' | 'html'; id: string }

export function validTagMetadata(value: Record<string, unknown>): boolean {
  const strings = (raw: unknown): boolean =>
    raw === undefined || (Array.isArray(raw) && raw.every((tag) => typeof tag === 'string'))
  return (
    strings(value.tags) &&
    strings(value.suppressedTags) &&
    (value.tagSources === undefined ||
      (Array.isArray(value.tagSources) &&
        value.tagSources.every(
          (entry) =>
            entry &&
            typeof entry === 'object' &&
            typeof entry.tag === 'string' &&
            ['manual', 'bot', 'inherited', 'ai'].includes(entry.source)
        )))
  )
}

export function readTagMetadata(value: Record<string, unknown>): Required<TagMetadata> {
  const strings = (raw: unknown): string[] =>
    Array.isArray(raw) ? raw.filter((tag): tag is string => typeof tag === 'string') : []
  const tagSources = Array.isArray(value.tagSources)
    ? value.tagSources.flatMap((entry) => {
        if (!entry || typeof entry !== 'object' || typeof entry.tag !== 'string') {
          return []
        }
        const source = (['manual', 'bot', 'inherited', 'ai'] as const).find(
          (source) => source === entry.source
        )
        return source ? [{ tag: entry.tag, source }] : []
      })
    : []
  return { tags: strings(value.tags), suppressedTags: strings(value.suppressedTags), tagSources }
}

export function parseTagTarget(value: string): TagTarget {
  const [kind, ...parts] = value.split(':')
  const id = parts.join(':')
  if ((kind !== 'session' && kind !== 'item' && kind !== 'html') || !id || /\s/.test(id)) {
    throw new Error('Expected session:here, session:<id>, item:<n|uid> or html:<id>')
  }
  return { kind, id }
}

export function tagKey(value: string): string {
  return value.normalize('NFKC').trim().replace(/^#\s*/, '').replace(/\s+/g, ' ').toLowerCase()
}

export function normalizeTag(value: string): string {
  const normalized = value.normalize('NFKC').trim().replace(/^#\s*/, '').replace(/\s+/g, ' ')
  const length = Array.from(normalized.replace(/\s/g, '')).length
  if (/[\p{Cc}\p{Cf}]/u.test(value) || length < 2 || length > 20 || normalized.includes('"')) {
    throw new Error('Tags must contain 2–20 visible characters')
  }
  return normalized
}

export function normalizeTags(values: readonly string[]): string[] {
  const seen = new Set<string>()
  return values.map(normalizeTag).filter((tag) => {
    const key = tagKey(tag)
    if (seen.has(key)) {
      return false
    }
    seen.add(key)
    return true
  })
}

export function applyTagDelta(
  metadata: TagMetadata,
  delta: TagDelta,
  source: TagSource
): Required<TagMetadata> {
  const tags = [...(metadata.tags ?? [])]
  const tagSources = [...(metadata.tagSources ?? [])]
  const suppressedTags = [...(metadata.suppressedTags ?? [])]
  for (const tag of delta.operation === 'remove'
    ? delta.tags.map((tag) => {
        if ([...tags, ...suppressedTags].some((value) => tagKey(value) === tagKey(tag))) {
          return tag
        }
        return normalizeTag(tag)
      })
    : normalizeTags(delta.tags)) {
    const key = tagKey(tag)
    const existing = tags.findIndex((value) => tagKey(value) === key)
    const origin = tagSources.find((value) => tagKey(value.tag) === key)?.source ?? 'manual'
    const suppressed = suppressedTags.findIndex((value) => tagKey(value) === key)
    if (delta.operation === 'remove') {
      if (source !== 'manual' && origin === 'manual') {
        continue
      }
      tags.splice(0, tags.length, ...tags.filter((value) => tagKey(value) !== key))
      tagSources.splice(
        0,
        tagSources.length,
        ...tagSources.filter((value) => tagKey(value.tag) !== key)
      )
      if (source === 'manual' && suppressed === -1) {
        suppressedTags.push(tag)
      }
    } else {
      if (source !== 'manual' && suppressed !== -1) {
        continue
      }
      if (existing === -1) {
        if (tags.length >= MAX_TAGS) {
          if (source === 'inherited' || source === 'ai') {
            continue
          }
          throw new Error('Maximum 10 tags per entity')
        }
        tags.push(tag)
        tagSources.push({ tag, source })
      } else if (source === 'manual' && origin !== 'manual') {
        const index = tagSources.findIndex((value) => tagKey(value.tag) === key)
        tagSources[index] = { tag: tags[existing], source }
      }
      if (source === 'manual' && suppressed !== -1) {
        suppressedTags.splice(
          0,
          suppressedTags.length,
          ...suppressedTags.filter((value) => tagKey(value) !== key)
        )
      }
    }
  }
  return { tags, tagSources, suppressedTags }
}

export function parseTagQuery(query: string): { tags: string[]; words: string[] } {
  const normalized = query.normalize('NFKC')
  const pattern = /(?:^|\s)#(?:"([^"]+)"|(\S+))/g
  const tags = Array.from(normalized.matchAll(pattern), (match) => tagKey(match[1] ?? match[2]))
  const words = normalized.replace(pattern, ' ').trim().toLowerCase().split(/\s+/).filter(Boolean)
  return { tags, words }
}

export function matchesTagQuery(
  query: string,
  tags: readonly string[] = [],
  fields: readonly (string | undefined | null)[] = []
): boolean {
  const parsed = parseTagQuery(query)
  const keys = new Set(tags.map(tagKey))
  const text = [...tags, ...fields].join(' ').normalize('NFKC').toLowerCase().replace(/\s+/g, ' ')
  return (
    parsed.tags.every((tag) => keys.has(tag)) && parsed.words.every((word) => text.includes(word))
  )
}

export function formatTagQuery(tag: string): string {
  return tag.includes(' ') ? `#"${tag}"` : `#${tag}`
}
