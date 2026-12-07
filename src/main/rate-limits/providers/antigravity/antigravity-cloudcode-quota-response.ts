import type {
  ProviderRateLimits,
  UsageRateLimitFailureKind
} from '../../../../shared/agent-usage/rate-limits/rate-limit-types'
import type { AntigravityCloudCodeCredentialSource } from './antigravity-cloudcode-credential'
import {
  antigravityUsageCancelled,
  antigravityUsageFailed,
  antigravityUsageUnavailable
} from './antigravity-usage-credential-gate'
import { ANTIGRAVITY_VAULT_ACCOUNT_REQUIRED_REASON } from './antigravity-usage-error'
import {
  buildAntigravityUsageReading,
  normalizeAntigravityUsageBucket,
  type AntigravityUsageBucket,
  type AntigravityUsageReading
} from './antigravity-usage-response'

const DEFAULT_CLI_VERSION = '1.5.22'

export type AntigravityCloudCodeQuotaResult =
  | {
      kind: 'ok'
      reading: AntigravityUsageReading
      credentialSource: AntigravityCloudCodeCredentialSource
      account?: { id: string | null; email: string | null }
    }
  | { kind: 'vault-account-required' }
  | { kind: 'cancelled' }
  | { kind: 'error'; failureKind: UsageRateLimitFailureKind; statusCode?: number; message: string }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null
}

/** Matches agy's CLI User-Agent format so Cloud Code returns full Gemini + 3P model quota groups. */
export function buildAntigravityCloudCodeUserAgent(options: {
  cliVersion?: string | null
  platform?: NodeJS.Platform
  arch?: string
  authMethod?: string | null
}): string {
  const version = options.cliVersion?.trim() || DEFAULT_CLI_VERSION
  const platform = options.platform ?? process.platform
  const arch = options.arch ?? process.arch
  const osType = platform === 'win32' ? 'windows' : platform
  const goArch = arch === 'x64' ? 'amd64' : arch
  const authMethod = options.authMethod?.trim() || 'consumer'
  return `antigravity/cli/${version} (os_type=${osType}; arch=${goArch}; auth_method=${authMethod})`
}

/** Extracts `cloudaicompanionProject` from `v1internal:loadCodeAssist`, ignoring `ineligibleTiers`. */
export function extractCloudCodeProject(payload: unknown): string | null {
  if (!isRecord(payload)) {
    return null
  }
  const project = payload.cloudaicompanionProject
  if (typeof project === 'string' && project.trim()) {
    return project.trim()
  }
  return isRecord(project) && typeof project.id === 'string' && project.id.trim()
    ? project.id.trim()
    : null
}

function parseCloudCodeBucketList(
  rawBuckets: unknown[],
  groupName: string
): AntigravityUsageBucket[] | null {
  const enabled = rawBuckets.filter(
    (bucket): bucket is Record<string, unknown> => isRecord(bucket) && bucket.disabled !== true
  )
  const parsed: AntigravityUsageBucket[] = []
  for (const bucket of enabled) {
    const normalized = normalizeAntigravityUsageBucket(
      {
        id: bucket.bucketId,
        name: bucket.displayName,
        window: bucket.window,
        remainingFraction: bucket.remainingFraction,
        resetTime: bucket.resetTime,
        disabled: bucket.disabled
      },
      groupName,
      enabled.length
    )
    if (!normalized) {
      return null
    }
    parsed.push(normalized)
  }
  return parsed
}

/** Parses `v1internal:retrieveUserQuotaSummary` JSON into Orca's standard `AntigravityUsageReading`. */
export function parseCloudCodeQuotaSummary(payload: unknown): AntigravityUsageReading | null {
  if (!isRecord(payload)) {
    return null
  }
  const groups = Array.isArray(payload.groups) ? payload.groups : null
  const topBuckets = Array.isArray(payload.buckets) ? payload.buckets : null
  if (!groups && !topBuckets) {
    return null
  }
  const parsed: AntigravityUsageBucket[] = []
  let hadBuckets = false
  if (groups) {
    for (const group of groups) {
      if (!isRecord(group)) {
        continue
      }
      const groupName = readString(group.displayName)
      const buckets = Array.isArray(group.buckets) ? group.buckets : []
      if (!groupName) {
        continue
      }
      if (buckets.length > 0) {
        hadBuckets = true
      }
      const groupBuckets = parseCloudCodeBucketList(buckets, groupName)
      if (!groupBuckets) {
        return null
      }
      parsed.push(...groupBuckets)
    }
  }
  if (parsed.length === 0 && topBuckets && topBuckets.length > 0) {
    hadBuckets = true
    const buckets = parseCloudCodeBucketList(topBuckets, 'Antigravity')
    if (!buckets) {
      return null
    }
    parsed.push(...buckets)
  }
  return hadBuckets && parsed.length === 0
    ? null
    : buildAntigravityUsageReading(parsed, readString(payload.description))
}

export function classifyCloudCodeHttpError(status: number): {
  failureKind: UsageRateLimitFailureKind
  message: string
} {
  if (status === 401) {
    return {
      failureKind: 'stale-token',
      message:
        'Antigravity direct quota token expired and could not be refreshed. Refresh your account in Settings → AI Provider Accounts → Antigravity.'
    }
  }
  if (status === 403) {
    return {
      failureKind: 'no-subscription',
      message:
        'Antigravity usage is not available. This account is signed in but not entitled to Antigravity quota.'
    }
  }
  if (status === 429) {
    return {
      failureKind: 'rate-limited',
      message:
        'Antigravity usage is not available right now. The Antigravity API is rate-limiting this account.'
    }
  }
  if (status >= 500 && status < 600) {
    return {
      failureKind: 'server',
      message:
        'Antigravity usage is not available right now. The Antigravity API returned a server error.'
    }
  }
  return {
    failureKind: 'usage-unavailable',
    message: `Antigravity direct quota request failed (HTTP ${status}).`
  }
}

export function mapCloudCodeQuotaFallbackToRateLimits(
  fallback: AntigravityCloudCodeQuotaResult,
  nowMs: number
): ProviderRateLimits {
  if (fallback.kind === 'cancelled') {
    return antigravityUsageCancelled(nowMs)
  }
  if (fallback.kind === 'vault-account-required') {
    return {
      ...antigravityUsageUnavailable(
        ANTIGRAVITY_VAULT_ACCOUNT_REQUIRED_REASON,
        'keychain-unavailable',
        nowMs
      ),
      usageMetadata: {
        source: 'oauth',
        attemptedSources: ['cli', 'oauth'],
        failureKind: 'keychain-unavailable',
        credentialSource: 'antigravity-vault-missing'
      }
    }
  }
  if (fallback.kind === 'error') {
    return {
      ...antigravityUsageFailed(fallback.message, fallback.failureKind, nowMs),
      usageMetadata: {
        source: 'oauth',
        attemptedSources: ['cli', 'oauth'],
        failureKind: fallback.failureKind
      }
    }
  }
  if (fallback.reading.buckets.length === 0) {
    return {
      ...antigravityUsageUnavailable(
        'Antigravity usage is not available. Antigravity reported no quota for this account.',
        'usage-unavailable',
        nowMs
      ),
      usageMetadata: {
        source: 'oauth',
        attemptedSources: ['cli', 'oauth'],
        failureKind: 'usage-unavailable',
        credentialSource: fallback.credentialSource
      }
    }
  }
  return {
    provider: 'antigravity',
    session: fallback.reading.session,
    weekly: fallback.reading.weekly,
    buckets: fallback.reading.buckets,
    updatedAt: nowMs,
    error: null,
    status: 'ok',
    usageMetadata: {
      source: 'oauth',
      attemptedSources: ['cli', 'oauth'],
      lastSuccessfulSource: 'oauth',
      credentialSource: fallback.credentialSource,
      ...(fallback.account ? { account: fallback.account } : {})
    }
  }
}
