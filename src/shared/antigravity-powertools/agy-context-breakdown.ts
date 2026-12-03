import type {
  AgyContextBreakdownSnapshot,
  AgyContextCategory,
  AgyRequestTelemetryRecord,
  AgyThroughputSample,
  AgyThroughputSummary
} from './agy-powertools-types'

export type RawContextCategoryInput = {
  key?: string
  label: string
  tokens: number
  children?: readonly { label: string; tokens: number }[]
}

export function apportionTokenCounts(weights: readonly number[], targetTotal: number): number[] {
  const totalWeight = weights.reduce((sum, w) => sum + Math.max(0, w), 0)
  if (!(totalWeight > 0) || !(targetTotal > 0)) {
    return weights.map(() => 0)
  }
  const exact = weights.map((w) => (targetTotal * Math.max(0, w)) / totalWeight)
  const counts = exact.map(Math.floor)
  const remainders = exact
    .map((value, index) => ({ index, remainder: value - counts[index] }))
    .sort((a, b) => b.remainder - a.remainder)
  const leftover = targetTotal - counts.reduce((sum, n) => sum + n, 0)
  for (let i = 0; i < leftover; i += 1) {
    counts[remainders[i % remainders.length].index] += 1
  }
  return counts
}

const CANONICAL_CONTEXT_CATEGORY_KEYS = new Set([
  'messages',
  'system',
  'tools',
  'skills',
  'subagents',
  'rules',
  'attachments',
  'unspecified',
  'free'
])

export function classifyContextCategoryKey(label: string, explicitKey?: string): string {
  const normalizedExplicit = explicitKey?.trim().toLowerCase()
  if (normalizedExplicit && CANONICAL_CONTEXT_CATEGORY_KEYS.has(normalizedExplicit)) {
    return normalizedExplicit
  }
  const lower = label.trim().toLowerCase()
  if (/subagent|sub-agent|worker|delegate/.test(lower)) {
    return 'subagents'
  }
  if (/skill/.test(lower)) {
    return 'skills'
  }
  if (/\brules?\b|guideline|policy/.test(lower)) {
    return 'rules'
  }
  if (/system|instruction|prompt/.test(lower)) {
    return 'system'
  }
  if (/tool|mcp|function/.test(lower)) {
    return 'tools'
  }
  if (/attach|file|image|artifact|workspace/.test(lower)) {
    return 'attachments'
  }
  if (/message|chat|conversation|history/.test(lower)) {
    return 'messages'
  }
  if (/free|remaining/.test(lower)) {
    return 'free'
  }
  return 'unspecified'
}

export function buildContextBreakdownSnapshot(params: {
  usedTokens: number
  maxTokens: number | null
  cachedInputTokens?: number
  uncachedInputTokens?: number
  rawCategories?: readonly RawContextCategoryInput[]
  compactions?: number
  modelName?: string | null
  source?: 'native-db' | 'provider-usage' | 'estimate'
}): AgyContextBreakdownSnapshot {
  const usedTokens = Math.max(0, Math.round(params.usedTokens))
  const maxTokens =
    params.maxTokens !== null && Number.isFinite(params.maxTokens) && params.maxTokens > 0
      ? Math.round(params.maxTokens)
      : null
  const pct = (tokens: number): number | null =>
    maxTokens && maxTokens > 0 ? Number(((tokens / maxTokens) * 100).toFixed(1)) : null

  const expanded: RawContextCategoryInput[] = []
  for (const group of params.rawCategories ?? []) {
    if (!Number.isFinite(group.tokens) || group.tokens <= 0) {
      continue
    }
    const skillChildren =
      /system/i.test(group.label) && Array.isArray(group.children)
        ? group.children.filter((c) => c.label.toLowerCase() === 'skills' && c.tokens > 0)
        : []
    if (skillChildren.length > 0) {
      const skillTokens = skillChildren.reduce((sum, c) => sum + c.tokens, 0)
      const rest = Math.max(0, group.tokens - skillTokens)
      if (rest > 0) {
        expanded.push({
          ...group,
          tokens: rest,
          children: group.children?.filter((c) => c.label.toLowerCase() !== 'skills')
        })
      }
      expanded.push({ key: 'skills', label: 'Skills', tokens: skillTokens })
    } else {
      expanded.push(group)
    }
  }

  const rawSum = expanded.reduce((sum, item) => sum + Math.max(0, item.tokens), 0)
  const apportioned =
    rawSum > 0 && usedTokens > 0
      ? apportionTokenCounts(
          expanded.map((item) => item.tokens),
          usedTokens
        )
      : expanded.map((item) => Math.round(item.tokens))

  const usedKeys = new Map<string, number>()
  const categories: AgyContextCategory[] = expanded.map((item, idx) => {
    const tokens = apportioned[idx] ?? 0
    const children =
      item.children && item.children.length > 1 && tokens > 0
        ? apportionTokenCounts(
            item.children.map((c) => c.tokens),
            tokens
          )
            .map((childTok, childIdx) => ({
              label: item.children![childIdx].label,
              tokens: childTok,
              percent: pct(childTok)
            }))
            .filter((c) => c.tokens > 0)
            .sort((a, b) => b.tokens - a.tokens)
        : undefined
    const semanticKey = classifyContextCategoryKey(item.label, item.key)
    const seenCount = usedKeys.get(semanticKey) ?? 0
    usedKeys.set(semanticKey, seenCount + 1)
    const key = seenCount === 0 ? semanticKey : `${semanticKey}-${seenCount + 1}`
    return {
      key,
      label: item.label,
      tokens,
      percent: pct(tokens),
      estimated: params.source !== 'native-db',
      tone: 'active',
      ...(children && children.length > 0 ? { children } : {})
    }
  })

  if (categories.length === 0 && usedTokens > 0) {
    categories.push({
      key: 'messages',
      label: 'Conversation context',
      tokens: usedTokens,
      percent: pct(usedTokens),
      estimated: true,
      tone: 'active'
    })
  }

  const freeTokens = maxTokens !== null ? Math.max(0, maxTokens - usedTokens) : null
  if (freeTokens !== null) {
    categories.push({
      key: 'free',
      label: 'Remaining budget',
      tokens: freeTokens,
      percent: pct(freeTokens),
      estimated: false,
      tone: 'free'
    })
  }

  const cachedInputTokens = Math.max(0, Math.round(params.cachedInputTokens ?? 0))
  const uncachedInputTokens = Math.max(
    0,
    Math.round(params.uncachedInputTokens ?? Math.max(0, usedTokens - cachedInputTokens))
  )
  const totalInput = cachedInputTokens + uncachedInputTokens

  return {
    usedTokens,
    maxTokens,
    usedPercent: pct(usedTokens),
    freeTokens,
    freePercent: freeTokens !== null ? pct(freeTokens) : null,
    cachedInputTokens,
    uncachedInputTokens,
    cacheReusePercent:
      totalInput > 0 ? Number(((cachedInputTokens / totalInput) * 100).toFixed(1)) : null,
    compactions: Math.max(0, params.compactions ?? 0),
    modelName: params.modelName ?? null,
    source: params.source ?? 'estimate',
    categories
  }
}

export function buildThroughputSummary(
  requests: readonly AgyRequestTelemetryRecord[],
  maxSamples = 20
): AgyThroughputSummary {
  const ordered = [...requests]
    .filter(
      (r) =>
        r.outputTokens > 0 &&
        typeof r.tps === 'number' &&
        Number.isFinite(r.tps) &&
        r.tps > 0 &&
        r.role !== 'compaction' &&
        r.role !== 'checkpoint'
    )
    .sort((a, b) => a.timestampMs - b.timestampMs)
    .slice(-maxSamples)

  const samples: AgyThroughputSample[] = ordered.map((r) => ({
    id: r.id,
    timestampMs: r.timestampMs,
    model: r.model,
    outputTokens: r.outputTokens,
    ttftMs: r.ttftMs,
    streamingMs: r.streamingMs,
    durationMs: r.durationMs,
    tps: r.tps ?? 0,
    tpsMode: r.tpsMode === 'stream' ? 'stream' : 'whole',
    retries: r.retries
  }))

  const ttftValues = samples
    .map((s) => s.ttftMs)
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0)
    .sort((a, b) => a - b)

  const avgTps =
    samples.length > 0
      ? Number((samples.reduce((sum, s) => sum + s.tps, 0) / samples.length).toFixed(1))
      : null
  const peakTps =
    samples.length > 0 ? Number(Math.max(...samples.map((s) => s.tps)).toFixed(1)) : null
  const p50TtftMs =
    ttftValues.length > 0 ? ttftValues[Math.floor((ttftValues.length - 1) * 0.5)] : null

  const latestSample = samples.at(-1)
  return {
    samples,
    latestTps: latestSample ? latestSample.tps : null,
    avgTps,
    peakTps,
    latestTtftMs: latestSample ? latestSample.ttftMs : null,
    p50TtftMs,
    totalOutputTokens: samples.reduce((sum, s) => sum + s.outputTokens, 0),
    retryCount: requests.reduce((sum, r) => sum + Math.max(0, r.retries), 0)
  }
}
