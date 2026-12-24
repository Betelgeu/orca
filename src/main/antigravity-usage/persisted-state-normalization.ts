import { ANTIGRAVITY_USAGE_SCHEMA_VERSION } from './antigravity-usage-provider'
import { normalizeAntigravityUsagePersistedDatabases } from './persisted-database-normalization'
import type { AntigravityUsagePersistedState } from './types'

export function getDefaultAntigravityUsageState(): AntigravityUsagePersistedState {
  return {
    schemaVersion: ANTIGRAVITY_USAGE_SCHEMA_VERSION,
    worktreeFingerprint: null,
    processedDatabases: [],
    sessions: [],
    dailyAggregates: [],
    scanState: {
      enabled: false,
      lastScanStartedAt: null,
      lastScanCompletedAt: null,
      lastScanError: null
    }
  }
}

export function normalizeAntigravityUsageState(
  state: AntigravityUsagePersistedState
): AntigravityUsagePersistedState {
  if (state.schemaVersion !== ANTIGRAVITY_USAGE_SCHEMA_VERSION) {
    const defaults = getDefaultAntigravityUsageState()
    return {
      ...defaults,
      scanState: { ...defaults.scanState, enabled: state.scanState?.enabled ?? false }
    }
  }
  return {
    ...state,
    processedDatabases: normalizeAntigravityUsagePersistedDatabases(state.processedDatabases),
    sessions: state.sessions ?? [],
    dailyAggregates: state.dailyAggregates ?? []
  }
}
