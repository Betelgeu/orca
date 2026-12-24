import {
  formatRateLimitUserFacingError,
  getKnownRateLimitErrorKey
} from './rate-limit-user-facing-error'
import type { UsageCopyTranslate } from './usage-copy-translate'

type AntigravityErrorCopySource = {
  provider: string
  error: string | null
  usageMetadata?: { credentialSource?: string; failureKind?: string }
}

function isAntigravityLocationIneligibleError(p: AntigravityErrorCopySource): boolean {
  return (
    p.provider === 'antigravity' &&
    Boolean(
      p.error && /eligibility check failed|not currently available in your location/i.test(p.error)
    )
  )
}

function isAntigravityVaultAccountRequiredError(p: AntigravityErrorCopySource): boolean {
  return (
    p.provider === 'antigravity' &&
    p.usageMetadata?.credentialSource === 'antigravity-vault-missing'
  )
}

export function getAntigravityUsageStatusLabel(
  p: AntigravityErrorCopySource,
  t: UsageCopyTranslate
): string | null {
  if (isAntigravityVaultAccountRequiredError(p)) {
    return t('agyPowertools.quota.vaultRequiredLabel', 'Save account to read quota')
  }
  if (isAntigravityLocationIneligibleError(p)) {
    return t('agyPowertools.quota.regionUnavailableLabel', 'Unavailable in region')
  }
  return null
}

export function getAntigravityUsageErrorMessage(
  p: AntigravityErrorCopySource,
  t: UsageCopyTranslate
): string | null {
  if (p.provider !== 'antigravity' || !p.error) {
    return null
  }
  if (isAntigravityVaultAccountRequiredError(p)) {
    return t(
      'agyPowertools.quota.vaultRequiredMessage',
      'Orca could not verify a saved account for the current Antigravity sign-in. In Settings → AI Provider Accounts → Antigravity, refresh accounts and save the current account if needed. Background refresh never asks for Keychain access.'
    )
  }
  if (isAntigravityLocationIneligibleError(p)) {
    return t(
      'agyPowertools.quota.regionUnavailableMessage',
      'Antigravity quota is unavailable for this account or region. Check your account eligibility.'
    )
  }
  if (
    getKnownRateLimitErrorKey(p.error) ===
    'auto.lib.rateLimits.errors.antigravityUnifiedSessionCliTooOld'
  ) {
    return formatRateLimitUserFacingError(p.error, t)
  }
  if (/update (?:`?agy|the agy CLI)|version could not be read/i.test(p.error)) {
    return t('agyPowertools.quota.updateCli', 'Update agy, then restart Orca and refresh usage.')
  }
  if (/without `secret-tool`/.test(p.error)) {
    return t(
      'agyPowertools.quota.keyringToolMissing',
      'Antigravity usage is not available on Linux without `secret-tool`. Install `libsecret-tools` (or your distribution’s equivalent), then refresh usage.'
    )
  }
  if (/system keyring is locked/.test(p.error)) {
    return t(
      'agyPowertools.quota.keyringLocked',
      'Antigravity usage is not available while the system keyring is locked. Unlock it, then refresh usage.'
    )
  }
  if (/did not answer in time/i.test(p.error)) {
    return t(
      'agyPowertools.quota.timeout',
      'Antigravity quota request timed out. Try refreshing again.'
    )
  }
  if (/proxy/i.test(p.error)) {
    return t(
      'agyPowertools.quota.proxyError',
      'Check proxy settings under Settings → Advanced → Network, then refresh usage.'
    )
  }
  switch (p.usageMetadata?.failureKind) {
    case 'missing-credentials':
      return t('agyPowertools.quota.signIn', 'Sign in to Antigravity, then refresh usage.')
    case 'stale-token':
      return t(
        'agyPowertools.quota.signInExpired',
        'Antigravity sign-in expired. Refresh your account in Settings → AI Provider Accounts → Antigravity.'
      )
    case 'keychain-unavailable':
      return t(
        'agyPowertools.quota.keychainUnavailable',
        'Antigravity credentials are unavailable. Check your account in Settings → AI Provider Accounts → Antigravity.'
      )
    case 'no-subscription':
      return t(
        'agyPowertools.quota.noSubscription',
        'This account is not entitled to Antigravity quota.'
      )
    case 'rate-limited':
      return t(
        'agyPowertools.quota.rateLimited',
        'Antigravity is limiting quota requests. Try again later.'
      )
    case 'server':
      return t(
        'agyPowertools.quota.serverError',
        'Antigravity returned a server error. Try again later.'
      )
    case 'network':
      return t(
        'agyPowertools.quota.networkError',
        'Unable to reach Antigravity. Check the network and refresh usage.'
      )
    case 'cli-unavailable':
      return t(
        'agyPowertools.quota.cliUnavailable',
        'Antigravity CLI is unavailable. Check your agy installation.'
      )
    case undefined:
    default:
      return t(
        'agyPowertools.quota.unavailable',
        'Antigravity did not report usable quota data. Try refreshing again.'
      )
  }
}
