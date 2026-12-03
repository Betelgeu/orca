import { join } from 'node:path'
import type {
  CursorUsageBreakdownKind,
  CursorUsageBreakdownRow,
  CursorUsageDailyPoint,
  CursorUsageRange,
  CursorUsageScope,
  CursorUsageSessionRow,
  CursorUsageSnapshot,
  CursorUsageSummary
} from '../../shared/agent-usage/analytics/cursor-usage-types'
import type { UsageStoreHost } from '../usage/usage-store-host'
import { UsageProviderStoreLifecycle } from '../usage/provider-lifecycle/usage-provider-store-lifecycle'
import { splitUsageCacheFileViaWorker } from '../usage/scan-worker/usage-scan-worker-spawn'
import {
  filterUsageDaily,
  filterUsageSessions
} from '../usage/reporting/range-query/usage-scope-filters'
import { cursorUsageProvider } from './cursor-usage-provider'
import {
  getDefaultCursorUsageState,
  normalizeCursorUsageState
} from './persisted-state-normalization'
import {
  buildCursorUsageBreakdownRows,
  buildCursorUsageDailyPoints,
  buildCursorUsageRecentSessions,
  buildCursorUsageSummary
} from './snapshot-rollups'
import type {
  CursorUsageDailyAggregate,
  CursorUsagePersistedState,
  CursorUsageSession
} from './types'

export class CursorUsageStore extends UsageProviderStoreLifecycle<
  'processedSources',
  CursorUsagePersistedState,
  'hasAnyCursorData'
> {
  constructor(host: UsageStoreHost) {
    super(host, {
      logTag: '[cursor-usage]',
      resolveCacheFile: () => join(host.userDataPath, 'orca-cursor-usage.json'),
      createDefaultState: getDefaultCursorUsageState,
      normalizeState: normalizeCursorUsageState,
      sourceKey: 'processedSources',
      dataPresenceKey: 'hasAnyCursorData',
      scan: cursorUsageProvider.scan,
      splitCacheFile: splitUsageCacheFileViaWorker
    })
  }

  getSnapshot(
    scope: CursorUsageScope,
    range: CursorUsageRange,
    recentSessionLimit = 10
  ): CursorUsageSnapshot {
    const daily = this.getFilteredDaily(scope, range)
    const sessions = this.getFilteredSessions(scope, range)
    return {
      scanState: this.getScanState(),
      summary: buildCursorUsageSummary(scope, range, daily, sessions),
      daily: buildCursorUsageDailyPoints(daily),
      modelBreakdown: buildCursorUsageBreakdownRows('model', scope, daily, sessions),
      projectBreakdown: buildCursorUsageBreakdownRows('project', scope, daily, sessions),
      recentSessions: buildCursorUsageRecentSessions(sessions, recentSessionLimit)
    }
  }

  async getSummary(scope: CursorUsageScope, range: CursorUsageRange): Promise<CursorUsageSummary> {
    await this.refresh(false)
    return buildCursorUsageSummary(
      scope,
      range,
      this.getFilteredDaily(scope, range),
      this.getFilteredSessions(scope, range)
    )
  }

  async getDaily(
    scope: CursorUsageScope,
    range: CursorUsageRange
  ): Promise<CursorUsageDailyPoint[]> {
    await this.refresh(false)
    return buildCursorUsageDailyPoints(this.getFilteredDaily(scope, range))
  }

  async getBreakdown(
    scope: CursorUsageScope,
    range: CursorUsageRange,
    kind: CursorUsageBreakdownKind
  ): Promise<CursorUsageBreakdownRow[]> {
    await this.refresh(false)
    return buildCursorUsageBreakdownRows(
      kind,
      scope,
      this.getFilteredDaily(scope, range),
      this.getFilteredSessions(scope, range)
    )
  }

  async getRecentSessions(
    scope: CursorUsageScope,
    range: CursorUsageRange,
    limit = 10
  ): Promise<CursorUsageSessionRow[]> {
    await this.refresh(false)
    return buildCursorUsageRecentSessions(this.getFilteredSessions(scope, range), limit)
  }

  private getFilteredDaily(
    scope: CursorUsageScope,
    range: CursorUsageRange
  ): CursorUsageDailyAggregate[] {
    return filterUsageDaily(this.state.dailyAggregates, scope, range)
  }

  private getFilteredSessions(
    scope: CursorUsageScope,
    range: CursorUsageRange
  ): CursorUsageSession[] {
    return filterUsageSessions(this.state.sessions, scope, range)
  }
}
