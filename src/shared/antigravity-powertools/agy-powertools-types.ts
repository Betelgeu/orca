import type { AgyAnalyticsRange, AgyPricingMode } from './agy-powertools-settings'

export type AgyQuotaTone = 'ok' | 'warn' | 'critical' | 'unknown'

export type AgyAgentLivePhase = 'idle' | 'thinking' | 'tool' | 'streaming' | 'waiting' | 'error'

export type AgyStepStatus = 'pending' | 'running' | 'complete' | 'skipped' | 'failed'

export type AgyStepItem = {
  title: string
  status: AgyStepStatus
}

export type AgyContextCategoryKey =
  | 'system'
  | 'skills'
  | 'subagents'
  | 'rules'
  | 'messages'
  | 'tools'
  | 'attachments'
  | 'unspecified'
  | 'cached'
  | 'uncached'
  | 'free'

export type AgyContextCategory = {
  key: string
  label: string
  tokens: number
  percent: number | null
  estimated: boolean
  tone: 'active' | 'cached' | 'free'
  children?: readonly { label: string; tokens: number; percent: number | null }[]
}

export type AgyContextBreakdownSnapshot = {
  usedTokens: number
  maxTokens: number | null
  usedPercent: number | null
  freeTokens: number | null
  freePercent: number | null
  cachedInputTokens: number
  uncachedInputTokens: number
  cacheReusePercent: number | null
  compactions: number
  modelName: string | null
  source: 'native-db' | 'provider-usage' | 'estimate'
  categories: AgyContextCategory[]
}

export type AgyThroughputSample = {
  id: string
  timestampMs: number
  model: string
  outputTokens: number
  ttftMs: number | null
  streamingMs: number | null
  durationMs: number | null
  tps: number
  tpsMode: 'stream' | 'whole'
  retries: number
}

export type AgyThroughputSummary = {
  samples: AgyThroughputSample[]
  latestTps: number | null
  avgTps: number | null
  peakTps: number | null
  latestTtftMs: number | null
  p50TtftMs: number | null
  totalOutputTokens: number
  retryCount: number
}

export type AgyQuotaPoolBucket = {
  id: string
  poolKey: string
  groupName: string
  window: '5h' | 'weekly' | 'other'
  remainingPercent: number
  usedPercent: number
  resetsAtMs: number | null
  tone: AgyQuotaTone
}

export type AgyDualRingQuotaSnapshot = {
  fiveHourRemainingPercent: number | null
  fiveHourResetsAtMs: number | null
  fiveHourTone: AgyQuotaTone
  weeklyRemainingPercent: number | null
  weeklyResetsAtMs: number | null
  weeklyTone: AgyQuotaTone
  pools: AgyQuotaPoolBucket[]
  updatedAtMs: number | null
  status: 'ok' | 'fetching' | 'unavailable' | 'error'
  error: string | null
}

export type AgySubagentEntry = {
  conversationId: string
  label: string
  role: string
  modelName: string
  status: 'running' | 'complete' | 'error'
  requestCount: number
  totalTokens: number
  costUsd: number | null
}

export type AgySubagentSummary = {
  activeCount: number
  completedCount: number
  totalCount: number
  totalTokens: number
  totalRequests: number
  totalCostUsd: number | null
  entries: AgySubagentEntry[]
}

export type AgySessionTelemetrySnapshot = {
  conversationId: string | null
  updatedAtMs: number
  phase: AgyAgentLivePhase
  phaseDetail: string
  elapsedMs: number | null
  steps: AgyStepItem[]
  stepsSource: 'update_steps' | 'task.md' | 'none'
  context: AgyContextBreakdownSnapshot | null
  throughput: AgyThroughputSummary
  subagents: AgySubagentSummary
}

export type AgyRequestTelemetryRecord = {
  id: string
  conversationId: string
  model: string
  role?: string
  timestampMs: number
  inputTokens: number
  outputTokens: number
  cacheReadTokens: number
  cacheWriteTokens: number
  thinkingTokens: number
  ttftMs: number | null
  streamingMs: number | null
  durationMs: number | null
  tps: number | null
  tpsMode: 'stream' | 'whole' | null
  retries: number
  error: string
  status: 'success' | 'error' | 'recorded'
}

export type AgyHeatmapCell = {
  date: string
  weekIndex: number
  dayOfWeek: number
  requests: number
  tokens: number
  level: 0 | 1 | 2 | 3 | 4
  isFuture: boolean
}

export type AgyModelHealthStatus = 'healthy' | 'degraded' | 'limited' | 'idle'

export type AgyModelHealthRow = {
  modelId: string
  displayName: string
  poolKey: string
  status: AgyModelHealthStatus
  requests: number
  errors: number
  errorRatePercent: number
  inputTokens: number
  outputTokens: number
  cacheReadTokens: number
  cacheWriteTokens: number
  totalTokens: number
  cacheHitRatePercent: number | null
  avgTtftMs: number | null
  avgTps: number | null
  costUsd: number | null
  quotaRemainingPercent: number | null
  quotaResetsAtMs: number | null
  lastError: string | null
}

export type AgyWeeklyCycleWindow = {
  startMs: number
  endMs: number
  resetsAtMs: number | null
  status: 'active' | 'expired' | 'unstarted' | 'fallback'
}

export type AgyWeeklyAnalyticsSnapshot = {
  range: AgyAnalyticsRange
  cycleWindow: AgyWeeklyCycleWindow
  updatedAtMs: number
  dataSources: string[]
  totalRequests: number
  successfulRequests: number
  errorRequests: number
  inputTokens: number
  outputTokens: number
  cacheReadTokens: number
  cacheWriteTokens: number
  totalTokens: number
  cacheHitRatePercent: number | null
  estimatedCostUsd: number | null
  estimatedCacheSavingsUsd: number
  unpricedRequests: number
  avgTps: number | null
  avgTtftMs: number | null
  heatmap: AgyHeatmapCell[]
  heatmapTotalTokens: number
  heatmapActiveDays: number
  models: AgyModelHealthRow[]
  quota: AgyDualRingQuotaSnapshot
}

export type AgyAnalyticsQuery = {
  range?: AgyAnalyticsRange
  pricingMode?: AgyPricingMode
  forceRefresh?: boolean
}

export type AgyThinkingTranslationRequest = {
  text: string
  targetLang: string
}

export type AgyThinkingTranslationResult = {
  ok: boolean
  translatedText: string
  targetLang: string
  engine: 'google-gtx' | 'fallback'
  cached: boolean
  error?: string
}

export type AgyIntentPredictionTurn = {
  role: 'user' | 'assistant'
  text: string
}

export type AgyIntentPredictionRequest = {
  conversationId: string
  turns: readonly AgyIntentPredictionTurn[]
  currentDraft: string
  language?: string
}

export type AgyIntentPredictionResult = {
  ok: boolean
  suggestion: string
  source: 'native-heuristic' | 'agy-cli' | 'cache'
  cached?: boolean
}
