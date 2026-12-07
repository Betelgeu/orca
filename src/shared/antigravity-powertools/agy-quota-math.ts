import type {
  ProviderRateLimits,
  RateLimitBucket
} from '../agent-usage/rate-limits/rate-limit-types'
import type {
  AgyDualRingQuotaSnapshot,
  AgyQuotaPoolBucket,
  AgyQuotaTone,
  AgyWeeklyCycleWindow
} from './agy-powertools-types'

export const AGY_FIVE_HOUR_WINDOW_MS = 5 * 60 * 60 * 1000
export const AGY_WEEKLY_WINDOW_MS = 7 * 24 * 60 * 60 * 1000

const WEEKLY_WINDOW_MINUTES = 10_080
const FIVE_HOUR_WINDOW_MINUTES = 300

export function classifyQuotaTone(remainingPercent: number | null): AgyQuotaTone {
  if (remainingPercent === null || !Number.isFinite(remainingPercent)) {
    return 'unknown'
  }
  if (remainingPercent <= 15) {
    return 'critical'
  }
  if (remainingPercent <= 35) {
    return 'warn'
  }
  return 'ok'
}

export function inferQuotaPoolKey(groupName = '', bucketId = ''): string {
  const combined = `${groupName} ${bucketId}`
  if (/argon/i.test(combined)) {
    return 'argon'
  }
  if (/claude|gpt|\b3p\b/i.test(combined)) {
    return 'claude'
  }
  if (/gemini/i.test(combined)) {
    return 'gemini'
  }
  const slug = combined
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return slug || 'general'
}

export function requestModelPoolKey(modelLabel = '', hasArgonPool = false): string {
  const raw = String(modelLabel || '')
  if (/claude|gpt/i.test(raw)) {
    return 'claude'
  }
  if (hasArgonPool && /argon/i.test(raw)) {
    return 'argon'
  }
  if (/gemini|orchestrator/i.test(raw)) {
    return 'gemini'
  }
  return 'general'
}

function classifyBucketWindow(bucket: RateLimitBucket): '5h' | 'weekly' | 'other' {
  const hint = `${bucket.windowName ?? ''} ${bucket.name}`
  if (bucket.windowMinutes === FIVE_HOUR_WINDOW_MINUTES || /5h/i.test(hint)) {
    return '5h'
  }
  if (bucket.windowMinutes === WEEKLY_WINDOW_MINUTES || /weekly|7d/i.test(hint)) {
    return 'weekly'
  }
  return 'other'
}

function clampPercent(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)))
}

export function buildDualRingQuotaSnapshot(
  rateLimits: ProviderRateLimits | null | undefined
): AgyDualRingQuotaSnapshot {
  if (!rateLimits) {
    return {
      fiveHourRemainingPercent: null,
      fiveHourResetsAtMs: null,
      fiveHourTone: 'unknown',
      weeklyRemainingPercent: null,
      weeklyResetsAtMs: null,
      weeklyTone: 'unknown',
      pools: [],
      updatedAtMs: null,
      status: 'unavailable',
      error: null
    }
  }

  const pools: AgyQuotaPoolBucket[] = (rateLimits.buckets ?? []).map((bucket, idx) => {
    const usedPercent = clampPercent(bucket.usedPercent)
    const remainingPercent = clampPercent(100 - usedPercent)
    const groupName = bucket.group ?? bucket.name
    const window = classifyBucketWindow(bucket)
    const id = `${inferQuotaPoolKey(groupName, bucket.name)}-${window}-${idx}`
    return {
      id,
      poolKey: inferQuotaPoolKey(groupName, bucket.name),
      groupName,
      window,
      remainingPercent,
      usedPercent,
      resetsAtMs: bucket.resetsAt ?? null,
      tone: classifyQuotaTone(remainingPercent)
    }
  })

  const tightestPool = (window: AgyQuotaPoolBucket['window']): AgyQuotaPoolBucket | undefined =>
    pools
      .filter((pool) => pool.window === window)
      .reduce<AgyQuotaPoolBucket | undefined>(
        (worst, pool) => (!worst || pool.usedPercent > worst.usedPercent ? pool : worst),
        undefined
      )
  const fiveHourPool = tightestPool('5h')
  const weeklyPool = tightestPool('weekly')
  const fiveHourRemainingPercent = rateLimits.session
    ? clampPercent(100 - rateLimits.session.usedPercent)
    : (fiveHourPool?.remainingPercent ?? null)
  const fiveHourResetsAtMs = rateLimits.session
    ? rateLimits.session.resetsAt
    : (fiveHourPool?.resetsAtMs ?? null)
  const weeklyRemainingPercent = rateLimits.weekly
    ? clampPercent(100 - rateLimits.weekly.usedPercent)
    : (weeklyPool?.remainingPercent ?? null)
  const weeklyResetsAtMs = rateLimits.weekly
    ? rateLimits.weekly.resetsAt
    : (weeklyPool?.resetsAtMs ?? null)

  const status: AgyDualRingQuotaSnapshot['status'] =
    rateLimits.status === 'ok'
      ? 'ok'
      : rateLimits.status === 'fetching'
        ? 'fetching'
        : rateLimits.status === 'error'
          ? 'error'
          : 'unavailable'

  return {
    fiveHourRemainingPercent,
    fiveHourResetsAtMs,
    fiveHourTone: classifyQuotaTone(fiveHourRemainingPercent),
    weeklyRemainingPercent,
    weeklyResetsAtMs,
    weeklyTone: classifyQuotaTone(weeklyRemainingPercent),
    pools,
    updatedAtMs: rateLimits.updatedAt > 0 ? rateLimits.updatedAt : null,
    status,
    error: rateLimits.error ?? null
  }
}

export type DualRingArcGeometry = {
  outerRadius: number
  outerCircumference: number
  outerDashOffset: number
  innerRadius: number
  innerCircumference: number
  innerDashOffset: number
}

export function computeDualRingArcs(params: {
  size: number
  outerStroke: number
  innerStroke: number
  gap: number
  outerPercent: number | null
  innerPercent: number | null
}): DualRingArcGeometry {
  const outerRadius = Math.max(1, (params.size - params.outerStroke) / 2)
  const innerRadius = Math.max(
    1,
    outerRadius - params.outerStroke / 2 - params.gap - params.innerStroke / 2
  )
  const outerCircumference = 2 * Math.PI * outerRadius
  const innerCircumference = 2 * Math.PI * innerRadius
  const outerClamped =
    params.outerPercent === null ? 0 : Math.max(0, Math.min(100, params.outerPercent))
  const innerClamped =
    params.innerPercent === null ? 0 : Math.max(0, Math.min(100, params.innerPercent))
  return {
    outerRadius,
    outerCircumference,
    outerDashOffset: outerCircumference * (1 - outerClamped / 100),
    innerRadius,
    innerCircumference,
    innerDashOffset: innerCircumference * (1 - innerClamped / 100)
  }
}

export function resolveWeeklyQuotaCycleWindow(
  quota: Pick<AgyDualRingQuotaSnapshot, 'weeklyResetsAtMs' | 'weeklyRemainingPercent' | 'pools'>,
  nowMs: number = Date.now()
): AgyWeeklyCycleWindow {
  const rollingStart = nowMs - AGY_WEEKLY_WINDOW_MS
  const weeklyPools = quota.pools.filter((pool) => pool.window === 'weekly')
  const activeResets = weeklyPools
    .map((p) => p.resetsAtMs)
    .filter((ts): ts is number => typeof ts === 'number' && Number.isFinite(ts) && ts > nowMs)

  if (activeResets.length > 0) {
    const earliestReset = Math.min(...activeResets)
    const earliestStart = Math.min(...activeResets.map((ts) => ts - AGY_WEEKLY_WINDOW_MS))
    return {
      startMs: Math.min(earliestStart, nowMs),
      endMs: nowMs,
      resetsAtMs: earliestReset,
      status: 'active'
    }
  }

  if (typeof quota.weeklyResetsAtMs === 'number' && Number.isFinite(quota.weeklyResetsAtMs)) {
    if (quota.weeklyResetsAtMs > nowMs) {
      return {
        startMs: quota.weeklyResetsAtMs - AGY_WEEKLY_WINDOW_MS,
        endMs: nowMs,
        resetsAtMs: quota.weeklyResetsAtMs,
        status: 'active'
      }
    }
    return {
      startMs: Math.max(quota.weeklyResetsAtMs, rollingStart),
      endMs: nowMs,
      resetsAtMs: quota.weeklyResetsAtMs,
      status: 'expired'
    }
  }

  if (quota.weeklyRemainingPercent === 100 && weeklyPools.length > 0) {
    return {
      startMs: rollingStart,
      endMs: nowMs,
      resetsAtMs: null,
      status: 'unstarted'
    }
  }

  return {
    startMs: rollingStart,
    endMs: nowMs,
    resetsAtMs: null,
    status: 'fallback'
  }
}

export function formatQuotaResetCountdown(
  resetsAtMs: number | null,
  nowMs: number = Date.now()
): string {
  if (resetsAtMs === null || !Number.isFinite(resetsAtMs)) {
    return '—'
  }
  const diffMs = resetsAtMs - nowMs
  if (diffMs <= 0) {
    return 'Resetting'
  }
  const totalMinutes = Math.ceil(diffMs / 60_000)
  const days = Math.floor(totalMinutes / (24 * 60))
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60)
  const minutes = totalMinutes % 60
  if (days > 0) {
    return `${days}d ${hours}h`
  }
  if (hours > 0) {
    return `${hours}h ${minutes}m`
  }
  return `${minutes}m`
}
