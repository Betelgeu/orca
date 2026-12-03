import type { AgyHeatmapCell, AgyRequestTelemetryRecord } from './agy-powertools-types'

const DAY_MS = 24 * 60 * 60 * 1000
const HEATMAP_WEEKS = 53
const HEATMAP_DAYS = HEATMAP_WEEKS * 7

function localDateKey(timestampMs: number): string {
  const date = new Date(timestampMs)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function build53WeekHeatmap(
  requests: readonly AgyRequestTelemetryRecord[],
  nowMs: number = Date.now()
): { cells: AgyHeatmapCell[]; totalTokens: number; activeDays: number } {
  const today = new Date(nowMs)
  today.setHours(0, 0, 0, 0)
  const todayMs = today.getTime()
  const todayDow = today.getDay()
  // Align week 52 to Saturday; future days after today stay marked isFuture.
  const gridEndMs = todayMs + (6 - todayDow) * DAY_MS
  const gridStartMs = gridEndMs - (HEATMAP_DAYS - 1) * DAY_MS

  const dailyTotals = new Map<string, { requests: number; tokens: number }>()
  for (const req of requests) {
    if (
      !Number.isFinite(req.timestampMs) ||
      req.timestampMs < gridStartMs ||
      req.timestampMs > nowMs
    ) {
      continue
    }
    const key = localDateKey(req.timestampMs)
    const entry = dailyTotals.get(key) ?? { requests: 0, tokens: 0 }
    entry.requests += 1
    entry.tokens += Math.max(
      0,
      req.inputTokens + req.outputTokens + req.cacheReadTokens + req.cacheWriteTokens
    )
    dailyTotals.set(key, entry)
  }

  const nonZeroTokens = [...dailyTotals.values()]
    .map((d) => d.tokens)
    .filter((t) => t > 0)
    .sort((a, b) => a - b)

  const quantile = (p: number): number => {
    if (nonZeroTokens.length === 0) {
      return 0
    }
    const idx = Math.min(nonZeroTokens.length - 1, Math.floor((nonZeroTokens.length - 1) * p))
    return nonZeroTokens[idx]
  }
  const q25 = quantile(0.25)
  const q50 = quantile(0.5)
  const q75 = quantile(0.75)

  const levelFor = (tokens: number, reqs: number): 0 | 1 | 2 | 3 | 4 => {
    if (tokens <= 0 && reqs <= 0) {
      return 0
    }
    if (tokens <= q25) {
      return 1
    }
    if (tokens <= q50) {
      return 2
    }
    if (tokens <= q75) {
      return 3
    }
    return 4
  }

  const cells: AgyHeatmapCell[] = []
  let totalTokens = 0
  let activeDays = 0

  for (let i = 0; i < HEATMAP_DAYS; i += 1) {
    const dayMs = gridStartMs + i * DAY_MS
    const isFuture = dayMs > todayMs
    const date = localDateKey(dayMs)
    const stats = isFuture ? undefined : dailyTotals.get(date)
    const reqs = stats?.requests ?? 0
    const tokens = stats?.tokens ?? 0
    if (tokens > 0 || reqs > 0) {
      activeDays += 1
      totalTokens += tokens
    }
    cells.push({
      date,
      weekIndex: Math.floor(i / 7),
      dayOfWeek: i % 7,
      requests: reqs,
      tokens,
      level: isFuture ? 0 : levelFor(tokens, reqs),
      isFuture
    })
  }

  return { cells, totalTokens, activeDays }
}
