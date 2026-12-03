import { describe, expect, it } from 'vitest'
import { buildUsageOverview } from './usage-overview-model'
import type { UsageOverviewInput } from './usage-overview-types'

function emptyInput(): UsageOverviewInput {
  return {
    claude: { scanState: null, summary: null, daily: [] },
    codex: { scanState: null, summary: null, daily: [] },
    opencode: { scanState: null, summary: null, daily: [] },
    muse: { scanState: null, summary: null, daily: [] },
    antigravity: { scanState: null, summary: null, daily: [] },
    cursor: { scanState: null, summary: null, daily: [] }
  }
}

describe('buildUsageOverview with Antigravity and Cursor', () => {
  it('aggregates Antigravity and Cursor tokens, costs, cache savings, and daily series alongside other providers', () => {
    const input = emptyInput()
    input.antigravity = {
      scanState: {
        enabled: true,
        isScanning: false,
        lastScanStartedAt: 1000,
        lastScanCompletedAt: 2000,
        lastScanError: null,
        hasAnyAntigravityData: true
      },
      summary: {
        scope: 'all',
        range: '30d',
        sessions: 12,
        events: 48,
        inputTokens: 500_000,
        cachedInputTokens: 400_000,
        cacheWriteInputTokens: 0,
        outputTokens: 25_000,
        reasoningOutputTokens: 8_000,
        totalTokens: 525_000,
        estimatedCostUsd: 0.74,
        estimatedCacheSavingsUsd: 1.14,
        hasUnpricedModels: false,
        topModel: 'Gemini 4 Neon (High)',
        topProject: 'agy-powertools',
        hasAnyAntigravityData: true
      },
      daily: [
        {
          day: '2026-12-02',
          inputTokens: 300_000,
          cachedInputTokens: 240_000,
          cacheWriteInputTokens: 0,
          outputTokens: 15_000,
          reasoningOutputTokens: 5_000,
          totalTokens: 315_000
        },
        {
          day: '2026-12-03',
          inputTokens: 200_000,
          cachedInputTokens: 160_000,
          cacheWriteInputTokens: 0,
          outputTokens: 10_000,
          reasoningOutputTokens: 3_000,
          totalTokens: 210_000
        }
      ]
    }
    input.cursor = {
      scanState: {
        enabled: true,
        isScanning: false,
        lastScanStartedAt: 1500,
        lastScanCompletedAt: 3000,
        lastScanError: null,
        hasAnyCursorData: true
      },
      summary: {
        scope: 'all',
        range: '30d',
        sessions: 5,
        events: 18,
        inputTokens: 200_000,
        cachedInputTokens: 0,
        outputTokens: 0,
        reasoningOutputTokens: 0,
        totalTokens: 200_000,
        estimatedCostUsd: null,
        hasUnpricedModels: false,
        tokenSource: 'context',
        topModel: 'grok-4.7',
        topProject: 'sglang (h20)',
        hasAnyCursorData: true
      },
      daily: [
        {
          day: '2026-12-03',
          inputTokens: 200_000,
          cachedInputTokens: 0,
          outputTokens: 0,
          reasoningOutputTokens: 0,
          totalTokens: 200_000
        }
      ]
    }

    const overview = buildUsageOverview(input)
    expect(overview.enabledProviderCount).toBe(2)
    expect(overview.dataProviderCount).toBe(2)
    expect(overview.sessions).toBe(17)
    expect(overview.activityCount).toBe(66)
    expect(overview.totalTokens).toBe(725_000)
    // Antigravity newInput = 100k, Cursor newInput = 200k => total newInput = 300k; cache = 400k
    expect(overview.newInputTokens).toBe(300_000)
    expect(overview.cacheTokens).toBe(400_000)
    expect(overview.outputTokens).toBe(25_000)
    expect(overview.reasoningTokens).toBe(8_000)
    expect(overview.cacheShare).toBeCloseTo(400_000 / 700_000, 6)
    expect(overview.estimatedCostUsd).toBeCloseTo(0.74, 6)
    expect(overview.estimatedCacheSavingsUsd).toBeCloseTo(1.14, 6)
    // Cursor has data with null cost while Antigravity has known cost -> partial cost warning
    expect(overview.hasPartialCost).toBe(true)
    expect(overview.activeDays).toBe(2)
    expect(overview.lastUpdatedAt).toBe(3000)
    expect(overview.bestDay?.day).toBe('2026-12-03')
    expect(overview.bestDay?.totalTokens).toBe(410_000)
    expect(overview.bestDay?.antigravityTokens).toBe(210_000)
    expect(overview.bestDay?.cursorTokens).toBe(200_000)

    const agyRow = overview.providers.find((p) => p.id === 'antigravity')
    const cursorRow = overview.providers.find((p) => p.id === 'cursor')
    expect(agyRow?.topModel).toBe('Gemini 4 Neon (High)')
    expect(cursorRow?.topProject).toBe('sglang (h20)')
  })
})
