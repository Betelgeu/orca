import { describe, expect, it } from 'vitest'
import {
  DEFAULT_AGY_POWERTOOLS_CONFIG,
  resolveAgyPowertoolsConfig
} from './agy-powertools-settings'
import {
  buildDualRingQuotaSnapshot,
  computeDualRingArcs,
  formatQuotaResetCountdown,
  resolveWeeklyQuotaCycleWindow
} from './agy-quota-math'
import { aggregateAgyWeeklyAnalytics, build53WeekHeatmap } from './agy-analytics-aggregator'
import {
  estimateAgyCacheSavingsUsd,
  estimateAgyRequestCostUsd,
  formatAgyCurrency
} from './agy-pricing-table'
import {
  buildTwentyDotMatrix,
  parseAgyChecklistMarkdown,
  parseAgyUpdateStepsToolCalls
} from './agy-step-matrix'
import {
  apportionTokenCounts,
  buildContextBreakdownSnapshot,
  buildThroughputSummary
} from './agy-context-breakdown'
import {
  deriveHeuristicNextIntent,
  maskTechnicalMarkdown,
  sanitizePredictedIntent,
  unmaskTechnicalMarkdown
} from './agy-markdown-masking'
import type { ProviderRateLimits } from '../agent-usage/rate-limits/rate-limit-types'
import type { AgyRequestTelemetryRecord } from './agy-powertools-types'

describe('AGY Powertools config defaults & normalization', () => {
  it('defaults Beta features, outer quota halo, and working input glow to OFF and analytics to weeklyQuota', () => {
    expect(DEFAULT_AGY_POWERTOOLS_CONFIG.betaThinkingTranslation).toBe(false)
    expect(DEFAULT_AGY_POWERTOOLS_CONFIG.betaInputIntentPrediction).toBe(false)
    expect(DEFAULT_AGY_POWERTOOLS_CONFIG.workingInputGlow).toBe(false)
    expect(DEFAULT_AGY_POWERTOOLS_CONFIG.composerQuotaHalo).toBe(false)
    expect(DEFAULT_AGY_POWERTOOLS_CONFIG.analyticsRange).toBe('weeklyQuota')
  })

  it('clamps speed and falls back cleanly on invalid inputs', () => {
    const parsed: Partial<typeof DEFAULT_AGY_POWERTOOLS_CONFIG> = JSON.parse(
      '{"workingInputGlowSpeed":999,"analyticsRange":"invalid","betaThinkingTranslation":true}'
    )
    const resolved = resolveAgyPowertoolsConfig(parsed)
    expect(resolved.workingInputGlowSpeed).toBe(200)
    expect(resolved.analyticsRange).toBe('weeklyQuota')
    expect(resolved.betaThinkingTranslation).toBe(true)
    expect(resolved.workingInputGlow).toBe(false)
  })
})

describe('Dual-ring quota math & weekly cycle window', () => {
  const nowMs = Date.UTC(2026, 11, 3, 12, 0, 0)
  const fiveHReset = nowMs + 2 * 60 * 60 * 1000
  const weeklyReset = nowMs + 3 * 24 * 60 * 60 * 1000

  const sampleLimits: ProviderRateLimits = {
    provider: 'antigravity',
    session: { usedPercent: 28, windowMinutes: 300, resetsAt: fiveHReset, resetDescription: null },
    weekly: {
      usedPercent: 42,
      windowMinutes: 10_080,
      resetsAt: weeklyReset,
      resetDescription: null
    },
    buckets: [
      {
        name: 'Gemini · 5h',
        group: 'Gemini',
        windowName: '5h',
        usedPercent: 28,
        windowMinutes: 300,
        resetsAt: fiveHReset,
        resetDescription: null
      },
      {
        name: 'Gemini · Weekly',
        group: 'Gemini',
        windowName: 'Weekly',
        usedPercent: 42,
        windowMinutes: 10_080,
        resetsAt: weeklyReset,
        resetDescription: null
      },
      {
        name: 'Claude / GPT · Weekly',
        group: 'Claude / GPT',
        windowName: 'Weekly',
        usedPercent: 92,
        windowMinutes: 10_080,
        resetsAt: weeklyReset,
        resetDescription: null
      }
    ],
    updatedAt: nowMs,
    error: null,
    status: 'ok'
  }

  it('extracts 5h/weekly remaining percentages, tones, and concentric arc dash offsets', () => {
    const quota = buildDualRingQuotaSnapshot(sampleLimits)
    expect(quota.fiveHourRemainingPercent).toBe(72)
    expect(quota.weeklyRemainingPercent).toBe(58)
    expect(quota.fiveHourTone).toBe('ok')
    expect(quota.weeklyTone).toBe('ok')
    expect(quota.pools).toHaveLength(3)
    expect(quota.pools[2].tone).toBe('critical')

    const arcs = computeDualRingArcs({
      size: 20,
      outerStroke: 2,
      innerStroke: 2,
      gap: 2,
      outerPercent: 75,
      innerPercent: 50
    })
    expect(arcs.outerRadius).toBeGreaterThan(arcs.innerRadius)
    expect(arcs.outerDashOffset).toBeCloseTo(arcs.outerCircumference * 0.25, 5)
    expect(arcs.innerDashOffset).toBeCloseTo(arcs.innerCircumference * 0.5, 5)
  })

  it('resolves exact 7-day weekly quota cycle window and reset countdown', () => {
    const quota = buildDualRingQuotaSnapshot(sampleLimits)
    const cycle = resolveWeeklyQuotaCycleWindow(quota, nowMs)
    expect(cycle.status).toBe('active')
    expect(cycle.resetsAtMs).toBe(weeklyReset)
    expect(cycle.startMs).toBe(weeklyReset - 7 * 24 * 60 * 60 * 1000)
    expect(formatQuotaResetCountdown(weeklyReset, nowMs)).toBe('3d 0h')
  })
})

describe('Weekly-cycle analytics, pricing, 53-week heatmap, and model health', () => {
  const nowMs = Date.UTC(2026, 11, 3, 12, 0, 0)
  const weeklyReset = nowMs + 2 * 24 * 60 * 60 * 1000

  const requests: AgyRequestTelemetryRecord[] = [
    {
      id: 'r1',
      conversationId: 'c1',
      model: 'Gemini 4 Neon (High)',
      timestampMs: nowMs - 2 * 60 * 60 * 1000,
      inputTokens: 100_000,
      outputTokens: 20_000,
      cacheReadTokens: 400_000,
      cacheWriteTokens: 0,
      thinkingTokens: 8_000,
      ttftMs: 420,
      streamingMs: 2500,
      durationMs: 2920,
      tps: 80,
      tpsMode: 'stream',
      retries: 0,
      error: '',
      status: 'success'
    },
    {
      id: 'r2',
      conversationId: 'c1',
      model: 'Claude Sonnet 5.5 (High)',
      timestampMs: nowMs - 24 * 60 * 60 * 1000,
      inputTokens: 50_000,
      outputTokens: 10_000,
      cacheReadTokens: 150_000,
      cacheWriteTokens: 10_000,
      thinkingTokens: 3_000,
      ttftMs: 650,
      streamingMs: 2000,
      durationMs: 2650,
      tps: 50,
      tpsMode: 'stream',
      retries: 1,
      error: '429 rate limited',
      status: 'error'
    },
    {
      id: 'r3-old',
      conversationId: 'c0',
      model: 'Gemini 4 Neon (High)',
      timestampMs: nowMs - 20 * 24 * 60 * 60 * 1000,
      inputTokens: 10_000,
      outputTokens: 2_000,
      cacheReadTokens: 20_000,
      cacheWriteTokens: 0,
      thinkingTokens: 0,
      ttftMs: 300,
      streamingMs: 1000,
      durationMs: 1300,
      tps: 60,
      tpsMode: 'stream',
      retries: 0,
      error: '',
      status: 'success'
    }
  ]

  it('calculates reference cost and cache savings accurately', () => {
    const cost = estimateAgyRequestCostUsd(requests[0], 'standard')
    // Neon: 0.1M * $3 + 0.4M * $0.15 + 0.02M * $15 = 0.3 + 0.06 + 0.3 = $0.66
    expect(cost).toBeCloseTo(0.66, 5)
    // Savings: 0.4M * ($3 - $0.15) = $1.14
    expect(estimateAgyCacheSavingsUsd(requests[0], 'standard')).toBeCloseTo(1.14, 5)
    expect(formatAgyCurrency(0.66, 'USD')).toBe('$0.66')
  })

  it('aggregates current weekly quota cycle, 53-week heatmap, and model health', () => {
    const quota = buildDualRingQuotaSnapshot({
      provider: 'antigravity',
      session: {
        usedPercent: 20,
        windowMinutes: 300,
        resetsAt: nowMs + 3_600_000,
        resetDescription: null
      },
      weekly: {
        usedPercent: 35,
        windowMinutes: 10_080,
        resetsAt: weeklyReset,
        resetDescription: null
      },
      buckets: [
        {
          name: 'Gemini',
          group: 'Gemini',
          usedPercent: 35,
          windowMinutes: 10_080,
          resetsAt: weeklyReset,
          resetDescription: null
        },
        {
          name: 'Claude / GPT',
          group: 'Claude / GPT',
          usedPercent: 95,
          windowMinutes: 10_080,
          resetsAt: weeklyReset,
          resetDescription: null
        }
      ],
      updatedAt: nowMs,
      error: null,
      status: 'ok'
    })

    const analytics = aggregateAgyWeeklyAnalytics({ requests, quota, nowMs })
    // Excludes r3-old (20 days ago) from weeklyQuota range, includes it in 53-week heatmap
    expect(analytics.range).toBe('weeklyQuota')
    expect(analytics.totalRequests).toBe(2)
    expect(analytics.inputTokens).toBe(150_000)
    expect(analytics.outputTokens).toBe(30_000)
    expect(analytics.cacheReadTokens).toBe(550_000)
    expect(analytics.cacheWriteTokens).toBe(10_000)
    expect(analytics.totalTokens).toBe(740_000)
    // Cache hit rate: 550k / (150k + 550k) = 78.6%
    expect(analytics.cacheHitRatePercent).toBe(78.6)
    expect(analytics.heatmap).toHaveLength(53 * 7)
    expect(analytics.heatmapActiveDays).toBe(3)

    const neon = analytics.models.find((m) => m.displayName.includes('Neon'))
    const claude = analytics.models.find((m) => m.displayName.includes('Claude'))
    expect(neon?.status).toBe('healthy')
    expect(claude?.status).toBe('limited')
  })

  it('builds a 371-cell 53-week heatmap with level bounds 0..4', () => {
    const map = build53WeekHeatmap(requests, nowMs)
    expect(map.cells).toHaveLength(371)
    expect(map.cells.every((c) => c.level >= 0 && c.level <= 4)).toBe(true)
  })
})

describe('Context breakdown, throughput, step parsing, 20-dot matrix, and Beta masking', () => {
  it('apportions context categories preserving exact total and splits Skills', () => {
    const apportioned = apportionTokenCounts([3, 1, 1], 100)
    expect(apportioned.reduce((a, b) => a + b, 0)).toBe(100)

    const snapshot = buildContextBreakdownSnapshot({
      usedTokens: 50_000,
      maxTokens: 200_000,
      cachedInputTokens: 40_000,
      uncachedInputTokens: 10_000,
      rawCategories: [
        {
          label: 'System Prompt',
          tokens: 15_000,
          children: [
            { label: 'Core instructions', tokens: 10_000 },
            { label: 'skills', tokens: 5_000 }
          ]
        },
        { label: 'Chat Messages', tokens: 25_000 },
        { label: 'Tool Outputs', tokens: 10_000 }
      ],
      source: 'native-db'
    })
    expect(snapshot.usedPercent).toBe(25)
    expect(snapshot.cacheReusePercent).toBe(80)
    expect(snapshot.categories.some((c) => c.key === 'skills')).toBe(true)
    expect(snapshot.categories.find((c) => c.key === 'free')?.tokens).toBe(150_000)
  })

  it('summarizes throughput excluding auxiliary compaction requests', () => {
    const summary = buildThroughputSummary([
      {
        id: 'a',
        conversationId: 'c1',
        model: 'Gemini 4 Neon',
        timestampMs: 1000,
        inputTokens: 100,
        outputTokens: 500,
        cacheReadTokens: 0,
        cacheWriteTokens: 0,
        thinkingTokens: 0,
        ttftMs: 400,
        streamingMs: 5000,
        durationMs: 5400,
        tps: 100,
        tpsMode: 'stream',
        retries: 0,
        error: '',
        status: 'success'
      },
      {
        id: 'b',
        conversationId: 'c1',
        model: 'Gemini 4 Neon',
        role: 'compaction',
        timestampMs: 2000,
        inputTokens: 100,
        outputTokens: 500,
        cacheReadTokens: 0,
        cacheWriteTokens: 0,
        thinkingTokens: 0,
        ttftMs: null,
        streamingMs: null,
        durationMs: 500,
        tps: 999,
        tpsMode: 'whole',
        retries: 0,
        error: '',
        status: 'success'
      }
    ])
    expect(summary.samples).toHaveLength(1)
    expect(summary.latestTps).toBe(100)
    expect(summary.p50TtftMs).toBe(400)
  })

  it('parses update_steps & markdown checklists and builds a 20-dot matrix', () => {
    const steps = parseAgyUpdateStepsToolCalls([
      {
        name: 'default_api:update_steps',
        args: {
          steps: [
            { title: 'Inspect codebase', status: 'done' },
            { title: 'Implement telemetry', status: 'done' },
            { title: 'Build UI', status: 'in_progress' },
            { title: 'Verify tests', status: 'pending' }
          ]
        }
      }
    ])
    expect(steps).toHaveLength(4)
    const matrix = buildTwentyDotMatrix(steps)
    expect(matrix.dots).toHaveLength(20)
    expect(matrix.completedCount).toBe(2)
    expect(matrix.percent).toBe(50)
    expect(matrix.dots.filter((d) => d === 'complete')).toHaveLength(10)
    expect(matrix.dots.filter((d) => d === 'running')).toHaveLength(5)

    const md = `- [ ] Parent\n  - [x] Leaf A\n  - [/] Leaf B\n- [ ] Leaf C`
    const parsedMd = parseAgyChecklistMarkdown(md)
    expect(parsedMd.map((s) => s.title)).toEqual(['Leaf A', 'Leaf B', 'Leaf C'])
  })

  it('masks and restores code blocks, inline code, URLs, and paths for thinking translation', () => {
    const input =
      'Check `src/main/index.ts` and https://example.com/docs then run:\n```ts\nconst x = 1\n```'
    const { masked, tokens } = maskTechnicalMarkdown(input)
    expect(masked).not.toContain('const x = 1')
    expect(masked).not.toContain('https://example.com/docs')
    expect(tokens.length).toBeGreaterThanOrEqual(3)

    const restored = unmaskTechnicalMarkdown(masked, tokens)
    expect(restored.intact).toBe(true)
    expect(restored.text).toBe(input)

    expect(sanitizePredictedIntent('- Next prompt: "Run unit tests now"')).toBe(
      'Run unit tests now'
    )
    expect(
      deriveHeuristicNextIntent(
        [{ role: 'assistant', text: 'I implemented the new service and updated the UI.' }],
        '',
        'en'
      )
    ).toContain('typecheck')
  })
})
