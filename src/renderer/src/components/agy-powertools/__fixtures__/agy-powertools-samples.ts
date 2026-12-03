import { i18n, loadRendererUiLanguage } from '@/i18n/i18n'
import { aggregateAgyWeeklyAnalytics } from '../../../../../shared/antigravity-powertools/agy-analytics-aggregator'
import {
  buildContextBreakdownSnapshot,
  buildThroughputSummary
} from '../../../../../shared/antigravity-powertools/agy-context-breakdown'
import { buildDualRingQuotaSnapshot } from '../../../../../shared/antigravity-powertools/agy-quota-math'
import type { AgyRequestTelemetryRecord } from '../../../../../shared/antigravity-powertools/agy-powertools-types'

const NOW = Date.UTC(2026, 11, 3, 15, 30, 0)
const DAY = 86_400_000

export async function ensureChineseLocale(): Promise<void> {
  await loadRendererUiLanguage('zh')
  await i18n.changeLanguage('zh')
  await new Promise((resolve) => window.setTimeout(resolve, 60))
}

export const SAMPLE_LIMITS = {
  provider: 'antigravity' as const,
  planType: 'Pro',
  session: {
    usedPercent: 18,
    windowMinutes: 300,
    resetsAt: NOW + 3.1 * 3_600_000,
    resetDescription: null
  },
  weekly: {
    usedPercent: 24,
    windowMinutes: 10_080,
    resetsAt: NOW + 4.2 * DAY,
    resetDescription: null
  },
  buckets: [
    {
      name: 'Gemini models · 5h',
      group: 'Gemini models',
      windowName: '5h',
      usedPercent: 18,
      windowMinutes: 300,
      resetsAt: NOW + 3.1 * 3_600_000,
      resetDescription: null
    },
    {
      name: 'Claude models · 5h',
      group: 'Claude models',
      windowName: '5h',
      usedPercent: 9,
      windowMinutes: 300,
      resetsAt: NOW + 3.1 * 3_600_000,
      resetDescription: null
    },
    {
      name: 'Gemini models · Weekly',
      group: 'Gemini models',
      windowName: 'Weekly',
      usedPercent: 24,
      windowMinutes: 10_080,
      resetsAt: NOW + 4.2 * DAY,
      resetDescription: null
    },
    {
      name: 'Claude models · Weekly',
      group: 'Claude models',
      windowName: 'Weekly',
      usedPercent: 12,
      windowMinutes: 10_080,
      resetsAt: NOW + 4.2 * DAY,
      resetDescription: null
    }
  ],
  updatedAt: NOW - 4 * 60_000,
  error: null,
  status: 'ok' as const
}

export const SAMPLE_QUOTA = buildDualRingQuotaSnapshot(SAMPLE_LIMITS)

export const SAMPLE_CONTEXT = buildContextBreakdownSnapshot({
  usedTokens: 257_400,
  maxTokens: 512_000,
  cachedInputTokens: 254_700,
  uncachedInputTokens: 2_700,
  compactions: 0,
  modelName: 'Gemini 4 Neon (High)',
  source: 'native-db',
  rawCategories: [
    {
      key: 'group-0',
      label: 'System Prompt',
      tokens: 3_000,
      children: [
        { label: 'artifacts', tokens: 1_100 },
        { label: 'slash_commands', tokens: 494 },
        { label: 'guidelines', tokens: 353 },
        { label: 'messaging', tokens: 284 }
      ]
    },
    { key: 'group-1', label: 'Subagents', tokens: 579 },
    { key: 'group-2', label: 'Skills', tokens: 2_900 },
    { key: 'group-3', label: 'Rules', tokens: 282 },
    { key: 'group-4', label: 'Unspecified', tokens: 10_500 },
    {
      key: 'group-5',
      label: 'Tools',
      tokens: 7_900,
      children: [
        { label: 'swarm', tokens: 1_700 },
        { label: 'edit_file', tokens: 919 },
        { label: 'update_steps', tokens: 754 },
        { label: 'run_command', tokens: 669 }
      ]
    },
    {
      key: 'group-6',
      label: 'Chat Messages',
      tokens: 232_200,
      children: [
        { label: '56: PLANNER_RESPONSE', tokens: 24_500 },
        { label: '98: PLANNER_RESPONSE', tokens: 22_300 },
        { label: '38: GENERIC', tokens: 11_500 },
        { label: '33: GENERIC', tokens: 11_400 }
      ]
    }
  ]
})

const SAMPLE_REQUESTS: AgyRequestTelemetryRecord[] = Array.from({ length: 420 }, (_, i) => {
  const daysAgo =
    i < 42 ? Math.floor(i / 6) : 7 + ((i * 7 + Math.floor(i / 5) * 13 + (i % 11) * 3) % 352)
  const model =
    i % 5 === 0
      ? 'Claude Opus 5.5 (High)'
      : i % 4 === 0
        ? 'Claude Sonnet 5.5 (High)'
        : i % 3 === 0
          ? 'Gemini 4 Hydrogen (High)'
          : 'Gemini 4 Neon (High)'
  const isError = i === 4 || i === 19 || i === 33
  const intensity = 1 + (i % 4)
  return {
    id: `req-${i}`,
    conversationId: `conv-${i % 6}`,
    model,
    timestampMs: NOW - daysAgo * DAY - (i % 8) * 1_800_000,
    inputTokens: (14_000 + (i % 7) * 4_800) * intensity,
    outputTokens: (1_400 + (i % 5) * 580) * intensity,
    cacheReadTokens: (90_000 + (i % 9) * 16_000) * intensity,
    cacheWriteTokens: i % 4 === 0 ? 6_500 * intensity : 0,
    thinkingTokens: 800 + (i % 4) * 300,
    ttftMs: 360 + (i % 6) * 85,
    streamingMs: 2_100 + (i % 5) * 420,
    durationMs: 2_500 + (i % 5) * 480,
    tps: Number((76 + Math.sin(i * 0.65) * 26 + (i % 3) * 7).toFixed(1)),
    tpsMode: 'stream',
    retries: isError ? 1 : 0,
    error: isError ? '503 upstream busy' : '',
    status: isError ? 'error' : 'success'
  }
})

export const SAMPLE_THROUGHPUT = buildThroughputSummary(SAMPLE_REQUESTS.slice(0, 14))

export const SAMPLE_ANALYTICS = aggregateAgyWeeklyAnalytics({
  requests: SAMPLE_REQUESTS,
  quota: SAMPLE_QUOTA,
  range: 'weeklyQuota',
  pricingMode: 'standard',
  dataSources: ['~/.gemini/antigravity', '~/.gemini/antigravity-cli'],
  nowMs: NOW
})

export const SAMPLE_STEPS = [
  { title: '解析原生 update_steps 清单与本地遥测', status: 'complete' as const },
  { title: '升级上下文多色分段与双环额度视觉', status: 'complete' as const },
  { title: '接入 /btw 支线聊天与 /fork 分支会话', status: 'complete' as const },
  { title: '运行单元测试并验证 check:changed 门禁', status: 'running' as const },
  { title: '完成简体中文界面截图与视觉核验', status: 'pending' as const },
  { title: '提交本地分支并回报完成状态', status: 'pending' as const }
]

export const SAMPLE_SUBAGENTS = {
  activeCount: 1,
  completedCount: 2,
  totalCount: 3,
  totalTokens: 142_800,
  totalRequests: 11,
  totalCostUsd: 0.34,
  entries: [
    {
      conversationId: 'sub-1',
      label: '代码库并发写入边界排查',
      role: 'Codebase Researcher',
      modelName: 'Gemini 4 Carbon',
      status: 'running' as const,
      requestCount: 4,
      totalTokens: 54_200,
      costUsd: 0.11
    },
    {
      conversationId: 'sub-2',
      label: '校验周限额周期与缓存命中统计',
      role: 'Quota Verifier',
      modelName: 'Gemini 4 Neon',
      status: 'complete' as const,
      requestCount: 5,
      totalTokens: 61_400,
      costUsd: 0.17
    },
    {
      conversationId: 'sub-3',
      label: '检查简中词典键位与排版对齐',
      role: 'Locale Auditor',
      modelName: 'Gemini 4 Hydrogen',
      status: 'complete' as const,
      requestCount: 2,
      totalTokens: 27_200,
      costUsd: 0.06
    }
  ]
}
