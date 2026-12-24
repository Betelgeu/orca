import type { AntigravityUsagePersistedDatabase } from './types'

export function normalizeAntigravityUsagePersistedDatabases(
  databases: readonly AntigravityUsagePersistedDatabase[] | undefined
): AntigravityUsagePersistedDatabase[] {
  if (!Array.isArray(databases)) {
    return []
  }
  return databases
    .filter((entry): entry is AntigravityUsagePersistedDatabase => Boolean(entry?.path))
    .map((entry) => ({
      ...entry,
      walStamp: typeof entry.walStamp === 'string' ? entry.walStamp : '',
      resolvedCwd: typeof entry.resolvedCwd === 'string' ? entry.resolvedCwd : null,
      sessions: Array.isArray(entry.sessions) ? entry.sessions : [],
      dailyAggregates: Array.isArray(entry.dailyAggregates) ? entry.dailyAggregates : [],
      ownedRequestIds: Array.isArray(entry.ownedRequestIds) ? entry.ownedRequestIds : [],
      hasDeferredClaims: Boolean(entry.hasDeferredClaims)
    }))
}
