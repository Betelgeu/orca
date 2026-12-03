import type { AgyCurrencyCode, AgyPricingMode } from './agy-powertools-settings'

export type AgyModelPriceRate = {
  model: string
  /** USD per 1M uncached input tokens */
  input: number
  /** USD per 1M cached input tokens */
  cacheRead: number
  /** USD per 1M cache write tokens (falls back to input when omitted) */
  cacheWrite?: number
  /** USD per 1M output tokens (includes thinking tokens) */
  output: number
  promoUntil?: string
  standardRate?: { input: number; cacheRead: number; output: number }
}

export type AgyCurrencyMeta = {
  code: AgyCurrencyCode
  symbol: string
  decimals: number
  rateFromUsd: number
}

export const AGY_MODEL_PRICING_TABLE: readonly AgyModelPriceRate[] = Object.freeze([
  {
    model: 'gemini-4-carbon',
    input: 2,
    cacheRead: 0.1,
    output: 10,
    promoUntil: '2026-12-01',
    standardRate: { input: 4, cacheRead: 0.2, output: 20 }
  },
  {
    model: 'gemini-4-argon',
    input: 2,
    cacheRead: 0.1,
    output: 10,
    promoUntil: '2026-12-01',
    standardRate: { input: 4, cacheRead: 0.2, output: 20 }
  },
  { model: 'gemini-4-neon', input: 3, cacheRead: 0.15, output: 15 },
  { model: 'gemini-4-hydrogen', input: 1.5, cacheRead: 0.075, output: 7.5 },
  { model: 'gemini-3.1-pro', input: 2, cacheRead: 0.2, output: 12 },
  { model: 'gemini-3.8-flash', input: 0.5, cacheRead: 0.05, output: 3 },
  { model: 'gemini-3.7-flash', input: 0.5, cacheRead: 0.05, output: 3 },
  { model: 'gemini-3.6-flash', input: 0.5, cacheRead: 0.05, output: 3 },
  { model: 'gemini-3.5-flash', input: 0.35, cacheRead: 0.035, output: 2.1 },
  { model: 'gemini-2.5-pro', input: 1.25, cacheRead: 0.31, output: 10 },
  { model: 'gemini-2.5-flash', input: 0.3, cacheRead: 0.075, output: 2.5 },
  { model: 'claude-opus-5-5', input: 4, cacheRead: 0.2, cacheWrite: 5, output: 20 },
  { model: 'claude-sonnet-5-5', input: 2, cacheRead: 0.1, cacheWrite: 2.5, output: 10 },
  { model: 'claude-opus-4-6', input: 5, cacheRead: 0.5, cacheWrite: 6.25, output: 25 },
  { model: 'claude-sonnet-4-6', input: 3, cacheRead: 0.3, cacheWrite: 3.75, output: 15 },
  { model: 'gpt-oss-120b', input: 1, cacheRead: 0.1, output: 4 }
])

export const AGY_CURRENCY_TABLE: Readonly<Record<AgyCurrencyCode, AgyCurrencyMeta>> = Object.freeze(
  {
    USD: { code: 'USD', symbol: '$', decimals: 2, rateFromUsd: 1 },
    CNY: { code: 'CNY', symbol: '¥', decimals: 2, rateFromUsd: 7.1 },
    EUR: { code: 'EUR', symbol: '€', decimals: 2, rateFromUsd: 0.92 },
    GBP: { code: 'GBP', symbol: '£', decimals: 2, rateFromUsd: 0.79 },
    JPY: { code: 'JPY', symbol: '¥', decimals: 0, rateFromUsd: 150 },
    HKD: { code: 'HKD', symbol: 'HK$', decimals: 2, rateFromUsd: 7.8 },
    TWD: { code: 'TWD', symbol: 'NT$', decimals: 2, rateFromUsd: 32.5 },
    KRW: { code: 'KRW', symbol: '₩', decimals: 0, rateFromUsd: 1380 }
  }
)

export function normalizeAgyModelPricingKey(modelLabel: string, role?: string): string {
  const raw = String(modelLabel || '').trim()
  if (/orchestrator/i.test(raw)) {
    if (role === 'execution' && /^orchestrator\b/i.test(raw)) {
      return 'gemini-4-hydrogen'
    }
    const claude = raw.match(/claude[\s-]*(opus|sonnet|haiku)[\s-]*(\d+)[.-](\d+)/i)
    if (claude) {
      return `claude-${claude[1].toLowerCase()}-${claude[2]}-${claude[3]}`
    }
    if (/hydrogen/i.test(raw)) {
      return 'gemini-4-hydrogen'
    }
    if (/neon/i.test(raw)) {
      return 'gemini-4-neon'
    }
    if (/argon/i.test(raw)) {
      return 'gemini-4-argon'
    }
    if (/carbon/i.test(raw)) {
      return 'gemini-4-carbon'
    }
    return role === 'execution' ? 'gemini-4-hydrogen' : 'gemini-4-carbon'
  }
  return raw
    .toLowerCase()
    .replace(/\([^)]*\)/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/(claude-(?:opus|sonnet|haiku)-\d+)\.(\d+)/, '$1-$2')
}

export function resolveAgyModelRate(
  modelLabel: string,
  options: { pricingMode?: AgyPricingMode; role?: string; dateIso?: string } = {}
): { input: number; cacheRead: number; cacheWrite: number; output: number } | null {
  const key = normalizeAgyModelPricingKey(modelLabel, options.role)
  let match: AgyModelPriceRate | undefined = AGY_MODEL_PRICING_TABLE.find((r) => r.model === key)
  if (!match) {
    for (const candidate of AGY_MODEL_PRICING_TABLE) {
      if (
        key.startsWith(`${candidate.model}-`) &&
        (!match || candidate.model.length > match.model.length)
      ) {
        match = candidate
      }
    }
  }
  if (!match) {
    return null
  }
  const pricingMode = options.pricingMode ?? 'standard'
  const day = options.dateIso ?? new Date().toISOString().slice(0, 10)
  const useStandard =
    match.standardRate !== undefined &&
    (pricingMode === 'standard' || (match.promoUntil !== undefined && day >= match.promoUntil))
  const active = useStandard && match.standardRate ? match.standardRate : match
  return {
    input: active.input,
    cacheRead: active.cacheRead,
    cacheWrite: match.cacheWrite ?? active.input,
    output: active.output
  }
}

export type AgyTokenCostInput = {
  model: string
  role?: string
  timestampMs?: number
  inputTokens: number
  outputTokens: number
  cacheReadTokens: number
  cacheWriteTokens?: number
}

export function estimateAgyRequestCostUsd(
  request: AgyTokenCostInput,
  pricingMode: AgyPricingMode = 'standard'
): number | null {
  const dateIso =
    typeof request.timestampMs === 'number' && Number.isFinite(request.timestampMs)
      ? new Date(request.timestampMs).toISOString().slice(0, 10)
      : undefined
  const rate = resolveAgyModelRate(request.model, { pricingMode, role: request.role, dateIso })
  if (!rate) {
    return null
  }
  const safe = (n: number | undefined): number =>
    typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : 0
  const usd =
    (safe(request.inputTokens) * rate.input +
      safe(request.cacheReadTokens) * rate.cacheRead +
      safe(request.cacheWriteTokens) * rate.cacheWrite +
      safe(request.outputTokens) * rate.output) /
    1_000_000
  return Number.isFinite(usd) ? usd : null
}

export function estimateAgyCacheSavingsUsd(
  request: AgyTokenCostInput,
  pricingMode: AgyPricingMode = 'standard'
): number {
  const cacheRead =
    typeof request.cacheReadTokens === 'number' && Number.isFinite(request.cacheReadTokens)
      ? Math.max(0, request.cacheReadTokens)
      : 0
  if (cacheRead === 0) {
    return 0
  }
  const dateIso =
    typeof request.timestampMs === 'number' && Number.isFinite(request.timestampMs)
      ? new Date(request.timestampMs).toISOString().slice(0, 10)
      : undefined
  const rate = resolveAgyModelRate(request.model, { pricingMode, role: request.role, dateIso })
  if (!rate) {
    return 0
  }
  const delta = Math.max(0, rate.input - rate.cacheRead)
  return (cacheRead * delta) / 1_000_000
}

export function formatAgyCurrency(
  usdValue: number | null,
  currency: AgyCurrencyCode = 'USD'
): string {
  if (usdValue === null || !Number.isFinite(usdValue)) {
    return '—'
  }
  const meta = AGY_CURRENCY_TABLE[currency] ?? AGY_CURRENCY_TABLE.USD
  const converted = usdValue * meta.rateFromUsd
  const abs = Math.abs(converted)
  const sign = converted < 0 ? '-' : ''
  if (meta.decimals === 0) {
    if (abs === 0) {
      return `${meta.symbol}0`
    }
    if (abs >= 1) {
      return `${sign}${meta.symbol}${Math.round(abs).toLocaleString('en-US')}`
    }
    return `${sign}<${meta.symbol}1`
  }
  return `${sign}${meta.symbol}${abs.toFixed(abs > 0 && abs < 0.01 ? 4 : 2)}`
}
