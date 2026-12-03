import type { AgyAnalyticsRange, AgyPricingMode } from './agy-powertools-settings'
import type {
  AgyDualRingQuotaSnapshot,
  AgyModelHealthRow,
  AgyModelHealthStatus,
  AgyRequestTelemetryRecord,
  AgyWeeklyAnalyticsSnapshot
} from './agy-powertools-types'
import { estimateAgyCacheSavingsUsd, estimateAgyRequestCostUsd } from './agy-pricing-table'
import {
  AGY_WEEKLY_WINDOW_MS,
  requestModelPoolKey,
  resolveWeeklyQuotaCycleWindow
} from './agy-quota-math'

import { build53WeekHeatmap } from './agy-activity-heatmap'

export { build53WeekHeatmap } from './agy-activity-heatmap'

const DAY_MS = 24 * 60 * 60 * 1000

function resolveRangeBounds(
  range: AgyAnalyticsRange,
  cycleStartMs: number,
  nowMs: number,
  requests: readonly AgyRequestTelemetryRecord[]
): { startMs: number; endMs: number } {
  if (range === 'weeklyQuota') {
    return { startMs: cycleStartMs, endMs: nowMs }
  }
  if (range === '24h') {
    return { startMs: nowMs - DAY_MS, endMs: nowMs }
  }
  if (range === '7d') {
    return { startMs: nowMs - AGY_WEEKLY_WINDOW_MS, endMs: nowMs }
  }
  if (range === '30d') {
    return { startMs: nowMs - 30 * DAY_MS, endMs: nowMs }
  }
  let oldest = nowMs - 30 * DAY_MS
  for (const r of requests) {
    if (Number.isFinite(r.timestampMs) && r.timestampMs < oldest) {
      oldest = r.timestampMs
    }
  }
  return { startMs: oldest, endMs: nowMs }
}

function deriveModelHealthStatus(params: {
  requests: number
  errors: number
  quotaRemainingPercent: number | null
}): AgyModelHealthStatus {
  if (params.quotaRemainingPercent !== null && params.quotaRemainingPercent <= 10) {
    return 'limited'
  }
  if (params.requests === 0) {
    return 'idle'
  }
  const errorRate = params.errors / params.requests
  if (errorRate >= 0.25) {
    return 'limited'
  }
  if (errorRate >= 0.05) {
    return 'degraded'
  }
  return 'healthy'
}

export function aggregateAgyWeeklyAnalytics(params: {
  requests: readonly AgyRequestTelemetryRecord[]
  quota: AgyDualRingQuotaSnapshot
  range?: AgyAnalyticsRange
  pricingMode?: AgyPricingMode
  dataSources?: string[]
  nowMs?: number
}): AgyWeeklyAnalyticsSnapshot {
  const nowMs = params.nowMs ?? Date.now()
  const range = params.range ?? 'weeklyQuota'
  const pricingMode = params.pricingMode ?? 'standard'
  const cycleWindow = resolveWeeklyQuotaCycleWindow(params.quota, nowMs)
  const bounds = resolveRangeBounds(range, cycleWindow.startMs, nowMs, params.requests)

  const filtered = params.requests.filter(
    (req) =>
      Number.isFinite(req.timestampMs) &&
      req.timestampMs >= bounds.startMs &&
      req.timestampMs <= bounds.endMs
  )

  let totalRequests = 0
  let successfulRequests = 0
  let errorRequests = 0
  let inputTokens = 0
  let outputTokens = 0
  let cacheReadTokens = 0
  let cacheWriteTokens = 0
  let costSum = 0
  let pricedCount = 0
  let unpricedRequests = 0
  let cacheSavingsSum = 0
  let tpsSum = 0
  let tpsCount = 0
  let ttftSum = 0
  let ttftCount = 0

  const hasArgonPool = params.quota.pools.some((p) => p.poolKey === 'argon')
  const modelMap = new Map<
    string,
    {
      displayName: string
      poolKey: string
      requests: number
      errors: number
      inputTokens: number
      outputTokens: number
      cacheReadTokens: number
      cacheWriteTokens: number
      costSum: number
      pricedCount: number
      ttftSum: number
      ttftCount: number
      tpsSum: number
      tpsCount: number
      lastError: string | null
    }
  >()

  for (const req of filtered) {
    totalRequests += 1
    if (req.status === 'error' || req.error.length > 0) {
      errorRequests += 1
    } else if (req.status === 'success') {
      successfulRequests += 1
    }
    const inTok = Math.max(0, req.inputTokens)
    const outTok = Math.max(0, req.outputTokens)
    const cacheRead = Math.max(0, req.cacheReadTokens)
    const cacheWrite = Math.max(0, req.cacheWriteTokens)
    inputTokens += inTok
    outputTokens += outTok
    cacheReadTokens += cacheRead
    cacheWriteTokens += cacheWrite

    const cost = estimateAgyRequestCostUsd(req, pricingMode)
    if (cost !== null) {
      costSum += cost
      pricedCount += 1
    } else {
      unpricedRequests += 1
    }
    cacheSavingsSum += estimateAgyCacheSavingsUsd(req, pricingMode)

    if (typeof req.tps === 'number' && Number.isFinite(req.tps) && req.tps > 0) {
      tpsSum += req.tps
      tpsCount += 1
    }
    if (typeof req.ttftMs === 'number' && Number.isFinite(req.ttftMs) && req.ttftMs > 0) {
      ttftSum += req.ttftMs
      ttftCount += 1
    }

    const displayName = req.model.trim() || 'Unknown Model'
    const modelId = displayName.toLowerCase().replace(/\s+/g, '-')
    const poolKey = requestModelPoolKey(displayName, hasArgonPool)
    const row = modelMap.get(modelId) ?? {
      displayName,
      poolKey,
      requests: 0,
      errors: 0,
      inputTokens: 0,
      outputTokens: 0,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
      costSum: 0,
      pricedCount: 0,
      ttftSum: 0,
      ttftCount: 0,
      tpsSum: 0,
      tpsCount: 0,
      lastError: null
    }
    row.requests += 1
    if (req.status === 'error' || req.error.length > 0) {
      row.errors += 1
      if (req.error) {
        row.lastError = req.error
      }
    }
    row.inputTokens += inTok
    row.outputTokens += outTok
    row.cacheReadTokens += cacheRead
    row.cacheWriteTokens += cacheWrite
    if (cost !== null) {
      row.costSum += cost
      row.pricedCount += 1
    }
    if (typeof req.ttftMs === 'number' && Number.isFinite(req.ttftMs) && req.ttftMs > 0) {
      row.ttftSum += req.ttftMs
      row.ttftCount += 1
    }
    if (typeof req.tps === 'number' && Number.isFinite(req.tps) && req.tps > 0) {
      row.tpsSum += req.tps
      row.tpsCount += 1
    }
    modelMap.set(modelId, row)
  }

  const models: AgyModelHealthRow[] = [...modelMap.entries()]
    .map(([modelId, row]) => {
      const poolBuckets = params.quota.pools.filter((p) => p.poolKey === row.poolKey)
      const weeklyBucket = poolBuckets.find((p) => p.window === 'weekly') ?? poolBuckets[0] ?? null
      const quotaRemainingPercent = weeklyBucket?.remainingPercent ?? null
      const quotaResetsAtMs = weeklyBucket?.resetsAtMs ?? null
      const totalPromptTokens = row.inputTokens + row.cacheReadTokens
      const totalModelTokens =
        row.inputTokens + row.outputTokens + row.cacheReadTokens + row.cacheWriteTokens
      return {
        modelId,
        displayName: row.displayName,
        poolKey: row.poolKey,
        status: deriveModelHealthStatus({
          requests: row.requests,
          errors: row.errors,
          quotaRemainingPercent
        }),
        requests: row.requests,
        errors: row.errors,
        errorRatePercent:
          row.requests > 0 ? Number(((row.errors / row.requests) * 100).toFixed(1)) : 0,
        inputTokens: row.inputTokens,
        outputTokens: row.outputTokens,
        cacheReadTokens: row.cacheReadTokens,
        cacheWriteTokens: row.cacheWriteTokens,
        totalTokens: totalModelTokens,
        cacheHitRatePercent:
          totalPromptTokens > 0
            ? Number(((row.cacheReadTokens / totalPromptTokens) * 100).toFixed(1))
            : null,
        avgTtftMs: row.ttftCount > 0 ? Math.round(row.ttftSum / row.ttftCount) : null,
        avgTps: row.tpsCount > 0 ? Number((row.tpsSum / row.tpsCount).toFixed(1)) : null,
        costUsd: row.pricedCount > 0 ? row.costSum : row.requests === 0 ? 0 : null,
        quotaRemainingPercent,
        quotaResetsAtMs,
        lastError: row.lastError
      }
    })
    .sort((a, b) => b.totalTokens - a.totalTokens || b.requests - a.requests)

  const totalInputWithCache = inputTokens + cacheReadTokens
  const heatmapResult = build53WeekHeatmap(params.requests, nowMs)

  return {
    range,
    cycleWindow,
    updatedAtMs: nowMs,
    dataSources: params.dataSources ?? [],
    totalRequests,
    successfulRequests,
    errorRequests,
    inputTokens,
    outputTokens,
    cacheReadTokens,
    cacheWriteTokens,
    totalTokens: inputTokens + outputTokens + cacheReadTokens + cacheWriteTokens,
    cacheHitRatePercent:
      totalInputWithCache > 0
        ? Number(((cacheReadTokens / totalInputWithCache) * 100).toFixed(1))
        : null,
    estimatedCostUsd: pricedCount > 0 ? costSum : totalRequests === 0 ? 0 : null,
    estimatedCacheSavingsUsd: Number(cacheSavingsSum.toFixed(4)),
    unpricedRequests,
    avgTps: tpsCount > 0 ? Number((tpsSum / tpsCount).toFixed(1)) : null,
    avgTtftMs: ttftCount > 0 ? Math.round(ttftSum / ttftCount) : null,
    heatmap: heatmapResult.cells,
    heatmapTotalTokens: heatmapResult.totalTokens,
    heatmapActiveDays: heatmapResult.activeDays,
    models,
    quota: params.quota
  }
}
