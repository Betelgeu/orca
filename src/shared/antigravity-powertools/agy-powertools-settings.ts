export type AgyAnalyticsRange = 'weeklyQuota' | '24h' | '7d' | '30d' | 'all'
export type AgyPricingMode = 'standard' | 'promo'
export type AgyCurrencyCode = 'USD' | 'CNY' | 'EUR' | 'GBP' | 'JPY' | 'HKD' | 'TWD' | 'KRW'
export type AgyQuotaHaloTone = 'semantic' | 'monochrome'
export type AgyQuotaWindowPreference = 'both' | '5h' | 'weekly'
export type AgyThinkingDisplayMode = 'bilingual' | 'replace'
export type AgyWorkingGlowPalette = 'gemini' | 'aurora' | 'accent' | 'quota'

export type AgyPowertoolsConfig = {
  enabled: boolean
  composerContextBreakdown: boolean
  composerThroughputSparkline: boolean
  composerDualRingQuota: boolean
  composerQuotaWindow: AgyQuotaWindowPreference
  composerQuotaHalo: boolean
  composerQuotaHaloTone: AgyQuotaHaloTone
  botHudEnabled: boolean
  botHudParticleSphere: boolean
  botHudPinnedNarrow: boolean
  analyticsRange: AgyAnalyticsRange
  pricingMode: AgyPricingMode
  currency: AgyCurrencyCode
  /** Beta: default OFF */
  betaThinkingTranslation: boolean
  betaThinkingDisplayMode: AgyThinkingDisplayMode
  betaThinkingTargetLang: string
  /** Beta: default OFF */
  betaInputIntentPrediction: boolean
  sidebarPowertoolsCard: boolean
  /** Working-state input box flowing shimmer/glow: default OFF */
  workingInputGlow: boolean
  workingInputGlowPalette: AgyWorkingGlowPalette
  workingInputGlowSpeed: number
}

export type AgyPowertoolsGlobalSettings = {
  agyPowertools?: Partial<AgyPowertoolsConfig>
}

export const AGY_ANALYTICS_RANGES: readonly AgyAnalyticsRange[] = [
  'weeklyQuota',
  '24h',
  '7d',
  '30d',
  'all'
] as const

export const AGY_CURRENCY_CODES: readonly AgyCurrencyCode[] = [
  'USD',
  'CNY',
  'EUR',
  'GBP',
  'JPY',
  'HKD',
  'TWD',
  'KRW'
] as const

export const AGY_WORKING_GLOW_PALETTES: readonly AgyWorkingGlowPalette[] = [
  'gemini',
  'aurora',
  'accent',
  'quota'
] as const

export const DEFAULT_AGY_POWERTOOLS_CONFIG: Readonly<AgyPowertoolsConfig> = Object.freeze({
  enabled: true,
  composerContextBreakdown: true,
  composerThroughputSparkline: true,
  composerDualRingQuota: false,
  composerQuotaWindow: 'both',
  composerQuotaHalo: false,
  composerQuotaHaloTone: 'semantic',
  botHudEnabled: true,
  botHudParticleSphere: true,
  botHudPinnedNarrow: false,
  analyticsRange: 'weeklyQuota',
  pricingMode: 'standard',
  currency: 'USD',
  betaThinkingTranslation: false,
  betaThinkingDisplayMode: 'bilingual',
  betaThinkingTargetLang: 'zh-CN',
  betaInputIntentPrediction: false,
  sidebarPowertoolsCard: false,
  workingInputGlow: false,
  workingInputGlowPalette: 'gemini',
  workingInputGlowSpeed: 100
})

function isOneOf<T extends string>(value: unknown, allowed: readonly T[]): value is T {
  return typeof value === 'string' && allowed.some((item) => item === value)
}

export const isAgyAnalyticsRange = (value: unknown): value is AgyAnalyticsRange =>
  isOneOf(value, AGY_ANALYTICS_RANGES)
export const isAgyPricingMode = (value: unknown): value is AgyPricingMode =>
  isOneOf(value, ['standard', 'promo'] as const)
export const isAgyCurrencyCode = (value: unknown): value is AgyCurrencyCode =>
  isOneOf(value, AGY_CURRENCY_CODES)
export const isAgyQuotaWindowPreference = (value: unknown): value is AgyQuotaWindowPreference =>
  isOneOf(value, ['both', '5h', 'weekly'] as const)
export const isAgyQuotaHaloTone = (value: unknown): value is AgyQuotaHaloTone =>
  isOneOf(value, ['semantic', 'monochrome'] as const)
export const isAgyWorkingGlowPalette = (value: unknown): value is AgyWorkingGlowPalette =>
  isOneOf(value, AGY_WORKING_GLOW_PALETTES)
export const isAgyThinkingDisplayMode = (value: unknown): value is AgyThinkingDisplayMode =>
  isOneOf(value, ['bilingual', 'replace'] as const)

function clampSpeed(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return DEFAULT_AGY_POWERTOOLS_CONFIG.workingInputGlowSpeed
  }
  return Math.min(200, Math.max(25, Math.round(value)))
}

export function resolveAgyPowertoolsConfig(
  input?: Partial<AgyPowertoolsConfig> | null
): AgyPowertoolsConfig {
  const src = input && typeof input === 'object' ? input : {}
  const targetLang =
    typeof src.betaThinkingTargetLang === 'string' && src.betaThinkingTargetLang.trim().length > 0
      ? src.betaThinkingTargetLang.trim().slice(0, 16)
      : DEFAULT_AGY_POWERTOOLS_CONFIG.betaThinkingTargetLang

  return {
    enabled: typeof src.enabled === 'boolean' ? src.enabled : DEFAULT_AGY_POWERTOOLS_CONFIG.enabled,
    composerContextBreakdown:
      typeof src.composerContextBreakdown === 'boolean'
        ? src.composerContextBreakdown
        : DEFAULT_AGY_POWERTOOLS_CONFIG.composerContextBreakdown,
    composerThroughputSparkline:
      typeof src.composerThroughputSparkline === 'boolean'
        ? src.composerThroughputSparkline
        : DEFAULT_AGY_POWERTOOLS_CONFIG.composerThroughputSparkline,
    composerDualRingQuota:
      typeof src.composerDualRingQuota === 'boolean'
        ? src.composerDualRingQuota
        : DEFAULT_AGY_POWERTOOLS_CONFIG.composerDualRingQuota,
    composerQuotaWindow: isOneOf(src.composerQuotaWindow, ['both', '5h', 'weekly'] as const)
      ? src.composerQuotaWindow
      : DEFAULT_AGY_POWERTOOLS_CONFIG.composerQuotaWindow,
    composerQuotaHalo:
      typeof src.composerQuotaHalo === 'boolean'
        ? src.composerQuotaHalo
        : DEFAULT_AGY_POWERTOOLS_CONFIG.composerQuotaHalo,
    composerQuotaHaloTone: isOneOf(src.composerQuotaHaloTone, ['semantic', 'monochrome'] as const)
      ? src.composerQuotaHaloTone
      : DEFAULT_AGY_POWERTOOLS_CONFIG.composerQuotaHaloTone,
    botHudEnabled:
      typeof src.botHudEnabled === 'boolean'
        ? src.botHudEnabled
        : DEFAULT_AGY_POWERTOOLS_CONFIG.botHudEnabled,
    botHudParticleSphere:
      typeof src.botHudParticleSphere === 'boolean'
        ? src.botHudParticleSphere
        : DEFAULT_AGY_POWERTOOLS_CONFIG.botHudParticleSphere,
    botHudPinnedNarrow:
      typeof src.botHudPinnedNarrow === 'boolean'
        ? src.botHudPinnedNarrow
        : DEFAULT_AGY_POWERTOOLS_CONFIG.botHudPinnedNarrow,
    analyticsRange: isOneOf(src.analyticsRange, AGY_ANALYTICS_RANGES)
      ? src.analyticsRange
      : DEFAULT_AGY_POWERTOOLS_CONFIG.analyticsRange,
    pricingMode: isOneOf(src.pricingMode, ['standard', 'promo'] as const)
      ? src.pricingMode
      : DEFAULT_AGY_POWERTOOLS_CONFIG.pricingMode,
    currency: isOneOf(src.currency, AGY_CURRENCY_CODES)
      ? src.currency
      : DEFAULT_AGY_POWERTOOLS_CONFIG.currency,
    betaThinkingTranslation:
      typeof src.betaThinkingTranslation === 'boolean'
        ? src.betaThinkingTranslation
        : DEFAULT_AGY_POWERTOOLS_CONFIG.betaThinkingTranslation,
    betaThinkingDisplayMode: isOneOf(src.betaThinkingDisplayMode, ['bilingual', 'replace'] as const)
      ? src.betaThinkingDisplayMode
      : DEFAULT_AGY_POWERTOOLS_CONFIG.betaThinkingDisplayMode,
    betaThinkingTargetLang: targetLang,
    betaInputIntentPrediction:
      typeof src.betaInputIntentPrediction === 'boolean'
        ? src.betaInputIntentPrediction
        : DEFAULT_AGY_POWERTOOLS_CONFIG.betaInputIntentPrediction,
    sidebarPowertoolsCard:
      typeof src.sidebarPowertoolsCard === 'boolean'
        ? src.sidebarPowertoolsCard
        : DEFAULT_AGY_POWERTOOLS_CONFIG.sidebarPowertoolsCard,
    workingInputGlow:
      typeof src.workingInputGlow === 'boolean'
        ? src.workingInputGlow
        : DEFAULT_AGY_POWERTOOLS_CONFIG.workingInputGlow,
    workingInputGlowPalette: isOneOf(src.workingInputGlowPalette, AGY_WORKING_GLOW_PALETTES)
      ? src.workingInputGlowPalette
      : DEFAULT_AGY_POWERTOOLS_CONFIG.workingInputGlowPalette,
    workingInputGlowSpeed: clampSpeed(src.workingInputGlowSpeed)
  }
}
