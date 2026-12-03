import { highestUsageKey } from '../usage/rollups/highest-usage-key'
import type {
  CursorUsageBreakdownKind,
  CursorUsageBreakdownRow,
  CursorUsageDailyPoint,
  CursorUsageRange,
  CursorUsageScope,
  CursorUsageSessionRow,
  CursorUsageSummary,
  CursorUsageTokenSource
} from '../../shared/agent-usage/analytics/cursor-usage-types'
import type { CursorUsageDailyAggregate, CursorUsageSession } from './types'

type TokenTotals = Pick<
  CursorUsageDailyPoint,
  'inputTokens' | 'cachedInputTokens' | 'outputTokens' | 'reasoningOutputTokens' | 'totalTokens'
>

function emptyTotals(): TokenTotals {
  return {
    inputTokens: 0,
    cachedInputTokens: 0,
    outputTokens: 0,
    reasoningOutputTokens: 0,
    totalTokens: 0
  }
}

function addTotals(target: TokenTotals, row: CursorUsageDailyAggregate): void {
  target.inputTokens += row.inputTokens
  target.cachedInputTokens += row.cachedInputTokens
  target.outputTokens += row.outputTokens
  target.reasoningOutputTokens += row.reasoningOutputTokens
  target.totalTokens += row.totalTokens
}

function resolveTokenSource(
  exactTokenEvents: number,
  contextTokenEvents: number
): CursorUsageTokenSource {
  if (exactTokenEvents > 0 && contextTokenEvents > 0) {
    return 'mixed'
  }
  if (exactTokenEvents > 0) {
    return 'exact'
  }
  if (contextTokenEvents > 0) {
    return 'context'
  }
  return 'none'
}

export function buildCursorUsageSummary(
  scope: CursorUsageScope,
  range: CursorUsageRange,
  filteredDaily: CursorUsageDailyAggregate[],
  filteredSessions: CursorUsageSession[]
): CursorUsageSummary {
  const totals = emptyTotals()
  let events = 0
  let exactTokenEvents = 0
  let contextTokenEvents = 0
  const byModel = new Map<string, number>()
  const byProject = new Map<string, number>()

  for (const row of filteredDaily) {
    addTotals(totals, row)
    const rowEvents = Math.max(row.turnCount, row.eventCount)
    events += rowEvents
    exactTokenEvents += row.exactTokenEvents
    contextTokenEvents += row.contextTokenEvents
    const weight = row.totalTokens > 0 ? row.totalTokens : rowEvents
    const model = row.model ?? 'Unknown model'
    byModel.set(model, (byModel.get(model) ?? 0) + weight)
    byProject.set(row.projectLabel, (byProject.get(row.projectLabel) ?? 0) + weight)
  }

  return {
    scope,
    range,
    sessions: filteredSessions.length,
    events,
    ...totals,
    estimatedCostUsd: null,
    hasUnpricedModels: false,
    tokenSource: resolveTokenSource(exactTokenEvents, contextTokenEvents),
    topModel: highestUsageKey(byModel),
    topProject: highestUsageKey(byProject),
    hasAnyCursorData: filteredSessions.length > 0 || filteredDaily.length > 0
  }
}

export function buildCursorUsageDailyPoints(
  filteredDaily: CursorUsageDailyAggregate[]
): CursorUsageDailyPoint[] {
  const byDay = new Map<string, CursorUsageDailyPoint>()
  for (const row of filteredDaily) {
    const existing = byDay.get(row.day) ?? { day: row.day, ...emptyTotals() }
    addTotals(existing, row)
    byDay.set(row.day, existing)
  }
  return [...byDay.values()].sort((left, right) => left.day.localeCompare(right.day))
}

export function buildCursorUsageBreakdownRows(
  kind: CursorUsageBreakdownKind,
  scope: CursorUsageScope,
  filteredDaily: CursorUsageDailyAggregate[],
  filteredSessions: CursorUsageSession[]
): CursorUsageBreakdownRow[] {
  const rows = new Map<string, CursorUsageBreakdownRow>()
  for (const daily of filteredDaily) {
    const key = kind === 'model' ? (daily.model ?? 'unknown') : daily.projectKey
    const label = kind === 'model' ? (daily.model ?? 'Unknown model') : daily.projectLabel
    const existing = rows.get(key) ?? { key, label, sessions: 0, events: 0, ...emptyTotals() }
    existing.events += Math.max(daily.turnCount, daily.eventCount)
    addTotals(existing, daily)
    rows.set(key, existing)
  }

  for (const session of filteredSessions) {
    const keys =
      kind === 'model'
        ? session.locationModelBreakdown
            .filter((entry) => scope === 'all' || entry.worktreeId !== null)
            .map((entry) => entry.modelKey)
        : session.locationBreakdown
            .filter((entry) => scope === 'all' || entry.worktreeId !== null)
            .map((entry) => entry.locationKey)
    for (const key of new Set(keys)) {
      const row = rows.get(key)
      if (row) {
        row.sessions++
      }
    }
  }

  return [...rows.values()].sort((left, right) =>
    right.totalTokens !== left.totalTokens
      ? right.totalTokens - left.totalTokens
      : right.events - left.events
  )
}

export function buildCursorUsageRecentSessions(
  filteredSessions: CursorUsageSession[],
  limit = 10
): CursorUsageSessionRow[] {
  return filteredSessions.slice(0, limit).map((session) => ({
    sessionId: session.sessionId,
    lastActiveAt: session.lastTimestamp,
    durationMinutes: Math.max(
      0,
      Math.round(
        (new Date(session.lastTimestamp).getTime() - new Date(session.firstTimestamp).getTime()) /
          60_000
      )
    ),
    projectLabel: session.primaryProjectLabel,
    model: session.primaryModel,
    events: Math.max(session.turnCount, session.eventCount),
    inputTokens: session.totalInputTokens,
    cachedInputTokens: session.totalCachedInputTokens,
    outputTokens: session.totalOutputTokens,
    reasoningOutputTokens: session.totalReasoningOutputTokens,
    totalTokens: session.totalTokens
  }))
}
