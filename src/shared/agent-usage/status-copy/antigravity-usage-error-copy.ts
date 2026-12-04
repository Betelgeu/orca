import type { UsageCopyTranslate } from './usage-copy-translate'

type AntigravityErrorCopySource = {
  provider: string
  error: string | null
  usageMetadata?: { credentialSource?: string }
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
  if (isAntigravityVaultAccountRequiredError(p)) {
    return t(
      'agyPowertools.quota.vaultRequiredMessage',
      'Antigravity CLI blocked /usage due to region eligibility, and Orca has no saved Antigravity account in its vault for direct quota fallback. Open Settings → AI Provider Accounts → Antigravity and click Refresh/Save Account once.'
    )
  }
  if (isAntigravityLocationIneligibleError(p)) {
    return t(
      'agyPowertools.quota.regionUnavailableMessage',
      'Antigravity reported that this account or current proxy egress region is not supported by daily-cloudcode-pa.googleapis.com. Route googleapis.com through a supported region or check your Google account region.'
    )
  }
  return null
}
