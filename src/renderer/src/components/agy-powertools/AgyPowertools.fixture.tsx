import { ArrowUp, Brain, ChevronDown, Paperclip } from 'lucide-react'
import { defineFixture } from '../../component-fixtures/component-fixture'
import { getDefaultSettings } from '../../../../shared/orca-profiles/constants'
import { createEmptyRateLimitState } from '../../../../shared/agent-usage/rate-limits/rate-limit-state-factory'
import { aggregateAgyWeeklyAnalytics } from '../../../../shared/antigravity-powertools/agy-analytics-aggregator'
import {
  buildContextBreakdownSnapshot,
  buildThroughputSummary
} from '../../../../shared/antigravity-powertools/agy-context-breakdown'
import { buildDualRingQuotaSnapshot } from '../../../../shared/antigravity-powertools/agy-quota-math'
import type { AgyRequestTelemetryRecord } from '../../../../shared/antigravity-powertools/agy-powertools-types'
import { AgyBotLiveHud } from './AgyBotLiveHud'
import { AgyComposerQuotaHalo, AgyComposerWorkingGlow } from './AgyComposerFrameOverlays'
import { AgyContextBreakdownPopover } from './AgyContextBreakdownPopover'
import { AgyDualRingQuota } from './AgyDualRingQuota'
import { AgySidebarStatusStrip } from './AgySidebarStatusStrip'
import { AgyThinkingTranslationBlock } from './AgyThinkingTranslationBlock'
import { AgyThroughputSparkline } from './AgyThroughputSparkline'
import { AgyPowertoolsSettingsPane } from '../settings/agy-powertools/AgyPowertoolsSettingsPane'

const NOW = Date.UTC(2026, 11, 3, 15, 30, 0)
const DAY = 86_400_000

const SAMPLE_LIMITS = {
  provider: 'antigravity' as const,
  session: {
    usedPercent: 22,
    windowMinutes: 300,
    resetsAt: NOW + 2.6 * 3_600_000,
    resetDescription: null
  },
  weekly: {
    usedPercent: 36,
    windowMinutes: 10_080,
    resetsAt: NOW + 3.4 * DAY,
    resetDescription: null
  },
  buckets: [
    {
      name: 'Gemini · 5h',
      group: 'Gemini',
      windowName: '5h',
      usedPercent: 22,
      windowMinutes: 300,
      resetsAt: NOW + 2.6 * 3_600_000,
      resetDescription: null
    },
    {
      name: 'Gemini · Weekly',
      group: 'Gemini',
      windowName: 'Weekly',
      usedPercent: 36,
      windowMinutes: 10_080,
      resetsAt: NOW + 3.4 * DAY,
      resetDescription: null
    },
    {
      name: 'Claude / GPT · Weekly',
      group: 'Claude / GPT',
      windowName: 'Weekly',
      usedPercent: 68,
      windowMinutes: 10_080,
      resetsAt: NOW + 3.4 * DAY,
      resetDescription: null
    }
  ],
  updatedAt: NOW,
  error: null,
  status: 'ok' as const
}

const SAMPLE_QUOTA = buildDualRingQuotaSnapshot(SAMPLE_LIMITS)

const SAMPLE_CONTEXT = buildContextBreakdownSnapshot({
  usedTokens: 128_400,
  maxTokens: 1_000_000,
  cachedInputTokens: 104_200,
  uncachedInputTokens: 24_200,
  compactions: 1,
  modelName: 'Gemini 4 Neon (High)',
  source: 'native-db',
  rawCategories: [
    {
      label: 'System Prompt',
      tokens: 24_000,
      children: [
        { label: 'Core instructions', tokens: 15_400 },
        { label: 'skills', tokens: 8_600 }
      ]
    },
    { label: 'Conversation Messages', tokens: 56_800 },
    { label: 'Tool Calls & Outputs', tokens: 34_200 },
    { label: 'Attachments & Files', tokens: 13_400 }
  ]
})

const SAMPLE_REQUESTS: AgyRequestTelemetryRecord[] = Array.from({ length: 120 }, (_, i) => {
  const daysAgo = i < 18 ? Math.floor(i / 5) : 7 + ((i * 11 + (i % 7) * 3) % 345)
  const model =
    i % 4 === 0
      ? 'Claude Sonnet 5.5 (High)'
      : i % 3 === 0
        ? 'Gemini 4 Hydrogen (High)'
        : 'Gemini 4 Neon (High)'
  return {
    id: `req-${i}`,
    conversationId: `conv-${i % 6}`,
    model,
    timestampMs: NOW - daysAgo * DAY - (i % 8) * 1_800_000,
    inputTokens: 18_000 + (i % 7) * 5_200,
    outputTokens: 1_600 + (i % 5) * 650,
    cacheReadTokens: 78_000 + (i % 9) * 12_000,
    cacheWriteTokens: i % 4 === 0 ? 6_500 : 0,
    thinkingTokens: 700 + (i % 4) * 300,
    ttftMs: 340 + (i % 6) * 85,
    streamingMs: 2_100 + (i % 5) * 420,
    durationMs: 2_500 + (i % 5) * 480,
    tps: Number((74 + Math.sin(i * 0.7) * 24 + (i % 3) * 6).toFixed(1)),
    tpsMode: 'stream',
    retries: i === 5 ? 1 : 0,
    error: i === 5 ? '503 upstream busy' : '',
    status: i === 5 ? 'error' : 'success'
  }
})

const SAMPLE_THROUGHPUT = buildThroughputSummary(SAMPLE_REQUESTS.slice(0, 14))
const SAMPLE_ANALYTICS = aggregateAgyWeeklyAnalytics({
  requests: SAMPLE_REQUESTS,
  quota: SAMPLE_QUOTA,
  range: 'weeklyQuota',
  pricingMode: 'standard',
  dataSources: ['~/.gemini/antigravity', '~/.gemini/antigravity-cli'],
  nowMs: NOW
})

const SAMPLE_STEPS = [
  { title: 'Study reference AGY Powertools architecture', status: 'complete' as const },
  { title: 'Wire native SQLite protobuf & quota IPC bridge', status: 'complete' as const },
  { title: 'Render dual-ring quota & throughput sparkline', status: 'complete' as const },
  { title: 'Build Bot Live HUD with 3D sphere & 20-dot matrix', status: 'running' as const },
  { title: 'Verify weekly-cycle analytics & 53-week heatmap', status: 'pending' as const },
  { title: 'Run unit tests & production build gate', status: 'pending' as const }
]

const SAMPLE_SUBAGENTS = {
  activeCount: 1,
  completedCount: 2,
  totalCount: 3,
  totalTokens: 142_800,
  totalRequests: 11,
  totalCostUsd: 0.34,
  entries: [
    {
      conversationId: 'sub-1',
      label: 'Codebase Researcher',
      role: 'Codebase Researcher',
      modelName: 'Gemini 4 Hydrogen',
      status: 'running' as const,
      requestCount: 4,
      totalTokens: 54_200,
      costUsd: 0.11
    },
    {
      conversationId: 'sub-2',
      label: 'Quota Verifier',
      role: 'Quota Verifier',
      modelName: 'Gemini 4 Neon',
      status: 'complete' as const,
      requestCount: 5,
      totalTokens: 61_400,
      costUsd: 0.17
    },
    {
      conversationId: 'sub-3',
      label: 'Schema Auditor',
      role: 'Schema Auditor',
      modelName: 'Gemini 4 Hydrogen',
      status: 'complete' as const,
      requestCount: 2,
      totalTokens: 27_200,
      costUsd: 0.06
    }
  ]
}

export const composerQuotaContext = defineFixture({
  width: 760,
  render: () => (
    <div className="flex min-h-[460px] flex-col justify-end bg-chat-pane p-6">
      <div className="mx-auto w-full max-w-[680px]">
        <div className="agy-working-glow-frame rounded-xl">
          <AgyComposerQuotaHalo remainingPercent={78} tone="ok" haloTone="semantic" />
          <div className="relative z-[3] rounded-xl border border-chat-composer-border bg-chat-composer-surface p-2 shadow-xs">
            <div className="min-h-12 px-2 py-1 text-sm text-chat-foreground-strong">
              Inspect the weekly quota cycle math and compare Gemini 4 Neon cache reuse across
              sessions.
            </div>
            <div className="flex items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span className="inline-flex size-7 items-center justify-center rounded-md hover:bg-accent">
                  <Paperclip className="size-4" />
                </span>
                <span className="rounded-md border border-border px-2 py-1 text-2xs text-foreground">
                  Gemini 4 Neon (High)
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="inline-flex items-center gap-0.5 rounded-md border border-border/70 bg-muted/35 px-1 py-0.5">
                  <AgyContextBreakdownPopover snapshot={SAMPLE_CONTEXT} defaultOpen />
                  <AgyThroughputSparkline summary={SAMPLE_THROUGHPUT} />
                  <AgyDualRingQuota quota={SAMPLE_QUOTA} />
                </div>
                <span className="inline-flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
                  <ArrowUp className="size-4" />
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
})

export const botHudExpanded = defineFixture({
  width: 420,
  render: () => (
    <div className="bg-background p-4">
      <AgyBotLiveHud
        phase="streaming"
        phaseDetail="Build Bot Live HUD with 3D sphere & 20-dot matrix"
        steps={SAMPLE_STEPS}
        quota={SAMPLE_QUOTA}
        subagents={SAMPLE_SUBAGENTS}
        showParticleSphere
        pinnedNarrow={false}
        onTogglePinNarrow={() => {}}
      />
    </div>
  )
})

export const botHudCollapsedNarrow = defineFixture({
  width: 320,
  render: () => (
    <div className="space-y-3 bg-background p-3">
      <AgyBotLiveHud
        phase="tool"
        phaseDetail="Build Bot Live HUD with 3D sphere & 20-dot matrix"
        steps={SAMPLE_STEPS}
        quota={SAMPLE_QUOTA}
        subagents={SAMPLE_SUBAGENTS}
        defaultCollapsed
        pinnedNarrow
        onTogglePinNarrow={() => {}}
      />
      <div className="rounded-xl border border-border bg-card/40 p-3 text-xs text-muted-foreground">
        Narrow split-pane transcript remains unobstructed while the AGY Live HUD stays pinned at the
        top edge.
      </div>
    </div>
  )
})

export const agyConfigAnalytics = defineFixture({
  width: 860,
  store: {
    settings: getDefaultSettings('/Users/dev')
  },
  render: () => (
    <div className="settings-view-shell bg-background p-6">
      <div className="mx-auto max-w-[784px]">
        <div className="mb-6">
          <h2 className="text-lg font-semibold text-foreground">AGY Powertools</h2>
          <p className="text-settings-detail text-muted-foreground">
            Native Antigravity telemetry, weekly quota cycle analytics, 53-week heatmap, live Bot
            HUD, and Beta controls.
          </p>
        </div>
        <AgyPowertoolsSettingsPane initialAnalyticsOverride={SAMPLE_ANALYTICS} />
      </div>
    </div>
  )
})

export const betaThinkingIntent = defineFixture({
  width: 720,
  store: {
    settings: {
      ...getDefaultSettings('/Users/dev'),
      agyPowertools: {
        betaThinkingTranslation: true,
        betaThinkingDisplayMode: 'bilingual',
        betaThinkingTargetLang: 'zh-CN',
        betaInputIntentPrediction: true
      }
    }
  },
  render: () => (
    <div className="space-y-4 bg-chat-pane p-5">
      <div className="rounded-xl border border-border bg-card/50 p-4">
        <div className="flex items-center gap-1.5 text-sm text-chat-foreground-faint">
          <Brain className="size-4" />
          <span>Thought for 4s</span>
          <ChevronDown className="size-3.5" />
        </div>
        <p className="mt-1.5 pl-5.5 text-sm text-chat-foreground-faint">
          Inspect `src/shared/antigravity-powertools/agy-quota-math.ts` to verify that
          `resolveWeeklyQuotaCycleWindow` derives `resetTimeMs - 7d` without breaking offline
          fallback.
        </p>
        <AgyThinkingTranslationBlock
          forceEnabled
          markdown="Inspect `src/shared/antigravity-powertools/agy-quota-math.ts` to verify that `resolveWeeklyQuotaCycleWindow` derives `resetTimeMs - 7d` without breaking offline fallback."
          initialTranslation="检查 `src/shared/antigravity-powertools/agy-quota-math.ts`，确认 `resolveWeeklyQuotaCycleWindow` 在计算 `resetTimeMs - 7d` 时不会破坏离线回退逻辑。"
        />
      </div>

      <div className="rounded-xl border border-chat-composer-border bg-chat-composer-surface p-2 shadow-xs">
        <div className="min-h-10 px-2 py-1 text-sm text-chat-foreground-faint">
          Run typecheck and tests to verify there are no regressions
        </div>
        <div className="flex items-center justify-between border-t border-border/50 px-2 pt-1.5 text-3xs text-muted-foreground">
          <span>Beta Intent Prediction active</span>
          <div className="flex items-center gap-1.5">
            <span className="rounded border border-border px-1 py-0.5 font-mono">Tab</span>
            <span>accept</span>
            <span>·</span>
            <span className="rounded border border-border px-1 py-0.5 font-mono">Esc</span>
            <span>dismiss</span>
          </div>
        </div>
      </div>
    </div>
  )
})

export const sidebarWorkingGlow = defineFixture({
  width: 820,
  store: {
    settings: {
      ...getDefaultSettings('/Users/dev'),
      agyPowertools: {
        sidebarPowertoolsCard: true,
        workingInputGlow: true,
        workingInputGlowPalette: 'gemini',
        workingInputGlowSpeed: 100
      }
    },
    rateLimits: {
      ...createEmptyRateLimitState(),
      antigravity: SAMPLE_LIMITS
    }
  },
  render: () => (
    <div className="grid grid-cols-[260px_1fr] gap-0 overflow-hidden rounded-xl border border-border bg-background">
      <aside className="flex flex-col justify-between border-r border-worktree-sidebar-border bg-worktree-sidebar pt-3 pb-2">
        <div className="space-y-1.5 px-3">
          <p className="text-3xs font-semibold uppercase tracking-wider text-muted-foreground">
            Workspaces
          </p>
          <div className="rounded-md bg-sidebar-accent px-2.5 py-2 text-xs font-medium text-foreground">
            orca / agy-powertools
            <span className="mt-0.5 block text-3xs text-chart-1">Antigravity · Working</span>
          </div>
          <div className="rounded-md px-2.5 py-2 text-xs text-muted-foreground">orca / main</div>
        </div>
        <div className="mt-24">
          <AgySidebarStatusStrip isWorkingOverride />
        </div>
      </aside>

      <div className="flex flex-col justify-end bg-chat-pane p-6">
        <div className="agy-working-glow-frame rounded-xl">
          <AgyComposerWorkingGlow active palette="gemini" speedPercent={100} />
          <div className="relative z-[3] rounded-xl border border-chat-composer-border bg-chat-composer-surface p-2.5 shadow-xs">
            <div className="min-h-12 px-1 text-sm text-chat-foreground-faint">
              Antigravity is streaming tool output… (working-state flowing input glow enabled)
            </div>
            <div className="mt-1 flex items-center justify-between text-2xs text-muted-foreground">
              <span>Palette: Gemini · 1.00x</span>
              <AgyDualRingQuota quota={SAMPLE_QUOTA} />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
})
