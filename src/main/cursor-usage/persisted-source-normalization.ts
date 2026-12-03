import type { CursorUsagePersistedSource } from './types'

export function normalizeCursorUsagePersistedSources(
  sources: readonly CursorUsagePersistedSource[] | undefined
): CursorUsagePersistedSource[] {
  if (!Array.isArray(sources)) {
    return []
  }
  return sources
    .filter((entry): entry is CursorUsagePersistedSource => Boolean(entry?.path))
    .map((entry) => ({
      ...entry,
      walStamp: typeof entry.walStamp === 'string' ? entry.walStamp : '',
      sessions: Array.isArray(entry.sessions) ? entry.sessions : [],
      dailyAggregates: Array.isArray(entry.dailyAggregates) ? entry.dailyAggregates : [],
      ownedSessionIds: Array.isArray(entry.ownedSessionIds) ? entry.ownedSessionIds : [],
      hasDeferredClaims: Boolean(entry.hasDeferredClaims)
    }))
}
