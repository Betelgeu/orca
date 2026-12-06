import {
  formatRateLimitUserFacingError,
  getKnownRateLimitErrorKey
} from './rate-limit-user-facing-error'
import type { UsageStatusCopySource } from './usage-error-copy'
import type { UsageCopyTranslate } from './usage-copy-translate'

const KIMI_SESSION_EXPIRED_KEYS: ReadonlySet<string> = new Set([
  'auto.lib.rateLimits.errors.kimiSessionExpiredLocal',
  'auto.lib.rateLimits.errors.kimiSessionExpiredWsl',
  'auto.lib.rateLimits.errors.kimiSessionExpiredWslDefault'
])

/** Kimi's expired-session copy names where to run kimi. */
export function formatKimiSessionExpired(
  p: UsageStatusCopySource,
  t: UsageCopyTranslate
): string | null {
  if (p.provider !== 'kimi') {
    return null
  }
  const key = getKnownRateLimitErrorKey(p.error)
  return key && KIMI_SESSION_EXPIRED_KEYS.has(key)
    ? formatRateLimitUserFacingError(p.error, t)
    : null
}
