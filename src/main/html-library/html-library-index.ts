import { randomUUID } from 'node:crypto'
import { applyTagDelta, type TagSource } from '../../shared/tags/tags'
import type { AgentJournalCursor } from '../../shared/agent-session/journal/agent-session-journal-identity'
import type {
  HtmlEntry,
  HtmlLibraryAction,
  HtmlLibrarySnapshot,
  HtmlMergeSuggestion,
  HtmlRevision
} from '../../shared/html-library/html-library'

const pair = (a: string, b: string): string => [a, b].sort().join(':')

export type Organization = { title: string; summary: string; tags: string[] }
export type Index = {
  entries: HtmlEntry[]
  ignored: string[]
  directories: string[]
  cursors: Record<string, AgentJournalCursor>
  organized?: Record<string, Organization>
  autoOrganize?: boolean
}

export function newEntry(revision: HtmlRevision): HtmlEntry {
  return {
    id: randomUUID(),
    revisions: [revision],
    tags: [],
    group: '',
    pinned: false,
    favorite: false,
    hidden: false,
    updatedAt: revision.createdAt
  }
}

export function combineRevision(target: HtmlRevision, source: HtmlRevision): void {
  for (const provenance of source.sources) {
    if (
      !target.sources.some(
        (value) =>
          value.host === provenance.host &&
          value.path === provenance.path &&
          value.sessionId === provenance.sessionId &&
          value.messageId === provenance.messageId &&
          value.workspaceId === provenance.workspaceId
      )
    ) {
      target.sources.push(provenance)
    }
  }
}

function similarText(left: string, right: string): boolean {
  if (left.length < 60 || right.length < 60) {
    return false
  }
  const grams = (text: string): Set<string> => {
    const normalized = text.toLowerCase().replace(/\s+/g, '')
    return new Set(
      Array.from({ length: Math.max(0, normalized.length - 2) }, (_, i) =>
        normalized.slice(i, i + 3)
      )
    )
  }
  const a = grams(left)
  const b = grams(right)
  const common = [...a].filter((gram) => b.has(gram)).length
  return common / Math.max(1, a.size + b.size - common) >= 0.88
}

export function librarySnapshot(index: Index): HtmlLibrarySnapshot {
  const suggestions: HtmlMergeSuggestion[] = []
  const visible = index.entries.filter((e) => !e.hidden)
  const ignored = new Set(index.ignored)
  const candidates = new Map<string, HtmlEntry[]>()
  for (const first of visible) {
    const a = first.revisions.at(-1)!
    const keys = [a.normalizedHash, a.title.toLowerCase(), a.suggestedTitle?.toLowerCase()].filter(
      (key): key is string => Boolean(key)
    )
    const matches = new Set(keys.flatMap((key) => candidates.get(key) ?? []))
    for (const second of matches) {
      if (ignored.has(pair(first.id, second.id))) {
        continue
      }
      const b = second.revisions.at(-1)!
      const normalized = a.normalizedHash === b.normalizedHash
      const similar =
        similarText(a.summary, b.summary) ||
        Boolean(
          a.suggestedSummary &&
          b.suggestedSummary &&
          similarText(a.suggestedSummary, b.suggestedSummary)
        )
      if (normalized || similar) {
        suggestions.push({
          first: first.id,
          second: second.id,
          reason: normalized ? 'normalized' : 'similar'
        })
      }
      if (suggestions.length >= 50) {
        break
      }
    }
    for (const key of keys) {
      candidates.set(key, [...(candidates.get(key) ?? []).slice(-31), first])
    }
    if (suggestions.length >= 50) {
      break
    }
  }
  return structuredClone({
    entries: index.entries,
    suggestions,
    directories: index.directories,
    autoOrganize: index.autoOrganize
  })
}

export function applyLibraryAction(
  index: Index,
  action: HtmlLibraryAction,
  undo: Pick<Index, 'entries' | 'ignored'> | undefined,
  tagSource: TagSource = 'manual'
): Index {
  const next = structuredClone(index)
  const entry = (id: string): HtmlEntry => {
    const found = next.entries.find((e) => e.id === id)
    if (!found) {
      throw new Error('Unknown HTML entry')
    }
    return found
  }
  switch (action.kind) {
    case 'tags': {
      const target = entry(action.id)
      if (target.tagsEdited && tagSource !== 'manual' && action.delta.operation === 'add') {
        break
      }
      Object.assign(target, applyTagDelta(target, action.delta, tagSource))
      break
    }
    case 'update': {
      const target = entry(action.id)
      const fields = action.metadata
      if (typeof fields.title === 'string') {
        target.title = fields.title.slice(0, 180)
      }
      if (typeof fields.summary === 'string') {
        target.summary = fields.summary.slice(0, 1000)
      }
      if (typeof fields.group === 'string') {
        target.group = fields.group.slice(0, 100)
      }
      for (const key of ['pinned', 'favorite', 'hidden'] as const) {
        if (typeof fields[key] === 'boolean') {
          target[key] = fields[key]
        }
      }
      break
    }
    case 'updateMany': {
      for (const id of new Set(action.ids)) {
        const target = entry(id)
        for (const key of ['pinned', 'favorite', 'hidden'] as const) {
          if (typeof action.metadata[key] === 'boolean') {
            target[key] = action.metadata[key]
          }
        }
      }
      break
    }
    case 'merge': {
      if (action.first === action.second) {
        throw new Error('Cannot merge an entry with itself')
      }
      const first = entry(action.first)
      const second = entry(action.second)
      for (const revision of second.revisions) {
        const existing = first.revisions.find((r) => r.hash === revision.hash)
        if (existing) {
          combineRevision(existing, revision)
        } else {
          first.revisions.push(revision)
        }
      }
      first.revisions.sort((a, b) => a.createdAt - b.createdAt)
      first.updatedAt = Math.max(first.updatedAt, second.updatedAt)
      next.entries = next.entries.filter((e) => e.id !== second.id)
      break
    }
    case 'split': {
      const target = entry(action.id)
      const revision = target.revisions.find((r) => r.hash === action.hash)
      if (!revision || target.revisions.length < 2) {
        throw new Error('Cannot split revision')
      }
      target.revisions = target.revisions.filter((r) => r !== revision)
      const separate = newEntry(revision)
      next.entries.push(separate)
      next.ignored.push(pair(target.id, separate.id))
      break
    }
    case 'ignore':
      next.ignored.push(pair(action.first, action.second))
      break
    case 'removeDirectory':
      next.directories = next.directories.filter((d) => d !== action.path)
      break
    case 'autoOrganize':
      next.autoOrganize = action.enabled === true
      break
    case 'undo':
      if (undo) {
        // Keep captures that arrived after the operation; never discard durable versions.
        const previous = structuredClone(undo)
        for (const current of next.entries) {
          const sameEntry = previous.entries.find((e) => e.id === current.id)
          if (sameEntry) {
            sameEntry.tags = current.tags
            sameEntry.tagSources = current.tagSources
            sameEntry.suppressedTags = current.suppressedTags
          }
          for (const revision of current.revisions) {
            const old = previous.entries
              .flatMap((e) => e.revisions)
              .find((r) => r.hash === revision.hash)
            if (old) {
              combineRevision(old, revision)
            } else {
              const owner = previous.entries.find((e) => e.id === current.id)
              if (owner) {
                owner.revisions.push(revision)
              } else {
                previous.entries.push({ ...current, revisions: [revision] })
              }
            }
          }
        }
        next.entries = previous.entries
        next.ignored = previous.ignored
      }
      break
  }
  return next
}
