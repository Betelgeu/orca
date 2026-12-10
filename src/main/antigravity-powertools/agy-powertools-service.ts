import { createHash } from 'node:crypto'
import { getProfileUserDataPath } from '../orca-profiles/profile-storage-paths'
import type { RateLimitService } from '../rate-limits/service/rate-limit-service'
import { isSafeAntigravityConversationId } from '../antigravity/antigravity-brain-paths'
import type {
  AgyAnalyticsQuery,
  AgyIntentPredictionRequest,
  AgyIntentPredictionResult,
  AgySessionTelemetrySnapshot,
  AgyThinkingTranslationRequest,
  AgyThinkingTranslationResult,
  AgyWeeklyAnalyticsSnapshot
} from '../../shared/antigravity-powertools/agy-powertools-types'
import { aggregateAgyWeeklyAnalytics } from '../../shared/antigravity-powertools/agy-analytics-aggregator'
import {
  buildContextBreakdownSnapshot,
  buildThroughputSummary
} from '../../shared/antigravity-powertools/agy-context-breakdown'
import {
  deriveHeuristicNextIntent,
  maskTechnicalMarkdown,
  sanitizePredictedIntent,
  unmaskTechnicalMarkdown
} from '../../shared/antigravity-powertools/agy-markdown-masking'
import { buildDualRingQuotaSnapshot } from '../../shared/antigravity-powertools/agy-quota-math'
import {
  readNativeStepsForConversation,
  readNativeSubagentsForConversation
} from './agy-brain-session-reader'
import {
  readAgyConversationDatabase,
  resolveAgyNativeDataDirs,
  scanAllAgyConversationDatabases,
  type ParsedAgyConversationDb
} from './agy-native-database-reader'

const TRANSLATION_CACHE_LIMIT = 256
const INTENT_CACHE_LIMIT = 64

const translationCache = new Map<string, string>()
const intentCache = new Map<string, string>()

function cacheSet<K, V>(map: Map<K, V>, key: K, value: V, limit: number): void {
  map.delete(key)
  map.set(key, value)
  while (map.size > limit) {
    const oldest = map.keys().next().value
    if (oldest === undefined) {
      break
    }
    map.delete(oldest)
  }
}

export class AgyPowertoolsService {
  private readonly rateLimits?: RateLimitService

  constructor(options: { rateLimits?: RateLimitService } = {}) {
    this.rateLimits = options.rateLimits
  }

  async getSessionTelemetry(conversationId?: string | null): Promise<AgySessionTelemetrySnapshot> {
    const nowMs = Date.now()
    const dataDirs = await resolveAgyNativeDataDirs(getProfileUserDataPath())
    let targetDb: ParsedAgyConversationDb | null = null

    if (conversationId && isSafeAntigravityConversationId(conversationId)) {
      for (const dir of dataDirs) {
        const found = await readAgyConversationDatabase(dir, conversationId)
        if (found) {
          targetDb = found
          break
        }
      }
    }

    if (!targetDb && !conversationId) {
      const scanned = await scanAllAgyConversationDatabases({ dataDirs })
      targetDb =
        scanned.conversations.sort((a, b) => b.latestTimestampMs - a.latestTimestampMs)[0] ?? null
    }

    const resolvedId = conversationId ?? targetDb?.conversationId ?? null
    const transcriptDirs = targetDb ? [targetDb.dataDir] : dataDirs
    const latestGen = targetDb?.generations.findLast(
      (g) => g.context !== null || (g.providerInputTokens ?? 0) > 0
    )

    const context = latestGen
      ? buildContextBreakdownSnapshot({
          usedTokens: latestGen.providerInputTokens ?? latestGen.context?.usedTokens ?? 0,
          maxTokens: latestGen.context?.maxTokens ?? null,
          cachedInputTokens: latestGen.cacheReadTokens,
          uncachedInputTokens: latestGen.inputTokens,
          rawCategories: latestGen.context?.categories,
          compactions: targetDb?.compactionCount ?? 0,
          modelName: latestGen.modelName || null,
          source: latestGen.context ? 'native-db' : 'provider-usage'
        })
      : null

    const throughput = buildThroughputSummary(targetDb?.requests ?? [])
    const { steps, source: stepsSource } = resolvedId
      ? await readNativeStepsForConversation(transcriptDirs, resolvedId)
      : { steps: [], source: 'none' as const }
    const subagentEntries = resolvedId
      ? await readNativeSubagentsForConversation(transcriptDirs, resolvedId)
      : []

    const activeSubagents = subagentEntries.filter((e) => e.status === 'running').length
    const completedSubagents = subagentEntries.length - activeSubagents
    const subagentCostEntries = subagentEntries
      .map((e) => e.costUsd)
      .filter((v): v is number => typeof v === 'number')
    const hasRunningStep = steps.some((s) => s.status === 'running')
    const hasFailedStep = steps.some((s) => s.status === 'failed')

    return {
      conversationId: resolvedId,
      updatedAtMs: nowMs,
      phase: hasFailedStep ? 'error' : hasRunningStep ? 'tool' : 'idle',
      phaseDetail: steps.find((s) => s.status === 'running')?.title ?? '',
      elapsedMs: null,
      steps,
      stepsSource,
      context,
      throughput,
      subagents: {
        activeCount: activeSubagents,
        completedCount: completedSubagents,
        totalCount: subagentEntries.length,
        totalTokens: subagentEntries.reduce((sum, e) => sum + e.totalTokens, 0),
        totalRequests: subagentEntries.reduce((sum, e) => sum + e.requestCount, 0),
        totalCostUsd:
          subagentCostEntries.length > 0
            ? Number(subagentCostEntries.reduce((sum, c) => sum + c, 0).toFixed(4))
            : null,
        entries: subagentEntries
      }
    }
  }

  async getWeeklyAnalytics(query: AgyAnalyticsQuery = {}): Promise<AgyWeeklyAnalyticsSnapshot> {
    const rateLimitState = this.rateLimits ? await this.rateLimits.getState() : null
    const quota = buildDualRingQuotaSnapshot(rateLimitState?.antigravity ?? null)
    const scanned = await scanAllAgyConversationDatabases({
      dataDirectory: getProfileUserDataPath(),
      forceRefresh: query.forceRefresh === true
    })
    return aggregateAgyWeeklyAnalytics({
      requests: scanned.requests,
      quota,
      range: query.range ?? 'weeklyQuota',
      pricingMode: query.pricingMode ?? 'standard',
      dataSources: scanned.dataSources
    })
  }

  async translateThinking(
    request: AgyThinkingTranslationRequest
  ): Promise<AgyThinkingTranslationResult> {
    const sourceText = String(request.text ?? '').trim()
    const targetLang = String(request.targetLang || 'zh-CN').trim() || 'zh-CN'
    if (!sourceText) {
      return {
        ok: true,
        translatedText: '',
        targetLang,
        engine: 'fallback',
        cached: false
      }
    }
    const cacheKey = createHash('sha256').update(`${targetLang}:${sourceText}`).digest('hex')
    const cached = translationCache.get(cacheKey)
    if (cached !== undefined) {
      return {
        ok: true,
        translatedText: cached,
        targetLang,
        engine: 'google-gtx',
        cached: true
      }
    }

    const { masked, tokens } = maskTechnicalMarkdown(sourceText.slice(0, 4000))
    const url = new URL('https://translate.googleapis.com/translate_a/single')
    url.searchParams.set('client', 'gtx')
    url.searchParams.set('sl', 'auto')
    url.searchParams.set('tl', targetLang)
    url.searchParams.set('dt', 't')
    url.searchParams.set('q', masked)

    try {
      const response = await fetch(url.toString(), {
        method: 'GET',
        signal: AbortSignal.timeout(8_000),
        headers: { Accept: 'application/json' }
      })
      if (!response.ok) {
        throw new Error(`Translation service returned HTTP ${response.status}`)
      }
      const payload: unknown = await response.json()
      const segments = Array.isArray(payload) && Array.isArray(payload[0]) ? payload[0] : []
      const translatedRaw = segments
        .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
        .join('')
      const restored = unmaskTechnicalMarkdown(translatedRaw, tokens).text.trim()
      if (!restored) {
        throw new Error('Empty translation response')
      }
      cacheSet(translationCache, cacheKey, restored, TRANSLATION_CACHE_LIMIT)
      return {
        ok: true,
        translatedText: restored,
        targetLang,
        engine: 'google-gtx',
        cached: false
      }
    } catch (error) {
      return {
        ok: false,
        translatedText: sourceText,
        targetLang,
        engine: 'fallback',
        cached: false,
        error: error instanceof Error ? error.message : 'Translation unavailable'
      }
    }
  }

  async predictIntent(request: AgyIntentPredictionRequest): Promise<AgyIntentPredictionResult> {
    const draft = String(request.currentDraft ?? '')
    const language = request.language ?? 'en'
    const lastTurnText = request.turns.at(-1)?.text.slice(0, 180) ?? ''
    const key = `${request.conversationId}:${language}:${draft.trim()}:${lastTurnText}`
    const cached = intentCache.get(key)
    if (cached !== undefined) {
      return { ok: true, suggestion: cached, source: 'cache', cached: true }
    }
    const rawSuggestion = deriveHeuristicNextIntent(request.turns, draft, language)
    const suggestion = sanitizePredictedIntent(rawSuggestion)
    cacheSet(intentCache, key, suggestion, INTENT_CACHE_LIMIT)
    return {
      ok: true,
      suggestion,
      source: 'native-heuristic',
      cached: false
    }
  }
}
