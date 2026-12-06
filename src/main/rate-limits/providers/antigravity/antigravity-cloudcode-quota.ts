import type { runProcess } from '@orca/process-host'
import type { LocalAccountRuntimeTarget } from '../../../../shared/agent-accounts/local-account-runtime'
import { readFetchResponseJsonWithinLimit } from '../../../../shared/network/fetch-response-body'
import {
  normalizeProxyUrl,
  type NetworkProxySettings
} from '../../../../shared/network/network-proxy'
import type { AntigravityNativeCredential } from '../../../antigravity/native-credential-codec'
import { abortSignalWithTimeout } from '../../../lib/abort-signal-with-timeout'
import { cancelUnreadResponseBody } from '../../../lib/unread-response-body'
import { getMainHttpClient, type MainHttpClient } from '../../../network/http-client'
import { ensureElectronProxyFromEnvironment } from '../../../network/proxy-settings'
import {
  refreshAntigravityCredentialViaIsolatedCli,
  resolveDefaultPromptFreeAntigravityCredential,
  type ResolvedAntigravityCloudCodeCredential
} from './antigravity-cloudcode-credential'
import {
  buildAntigravityCloudCodeUserAgent,
  classifyCloudCodeHttpError,
  extractCloudCodeProject,
  parseCloudCodeQuotaSummary,
  type AntigravityCloudCodeQuotaResult
} from './antigravity-cloudcode-quota-response'

export {
  refreshAntigravityCredentialViaIsolatedCli,
  resolvePromptFreeAntigravityCredentialFromDeps,
  type AntigravityCloudCodeCredentialSource,
  type ResolvedAntigravityCloudCodeCredential
} from './antigravity-cloudcode-credential'
export {
  buildAntigravityCloudCodeUserAgent,
  extractCloudCodeProject,
  mapCloudCodeQuotaFallbackToRateLimits,
  parseCloudCodeQuotaSummary,
  type AntigravityCloudCodeQuotaResult
} from './antigravity-cloudcode-quota-response'

const CLOUDCODE_BASE_URL = 'https://daily-cloudcode-pa.googleapis.com'
const LOAD_CODE_ASSIST_URL = `${CLOUDCODE_BASE_URL}/v1internal:loadCodeAssist`
const RETRIEVE_USER_QUOTA_SUMMARY_URL = `${CLOUDCODE_BASE_URL}/v1internal:retrieveUserQuotaSummary`
const CLOUDCODE_REQUEST_TIMEOUT_MS = 15_000
const CLOUDCODE_MAX_RESPONSE_BYTES = 256 * 1024
const TOKEN_EXPIRY_SKEW_MS = 60_000
const REFRESH_COOLDOWN_MS = 60_000

const lastRefreshAttemptByKey = new Map<string, number>()

export type FetchAntigravityCloudCodeQuotaOptions = {
  target: LocalAccountRuntimeTarget
  cliVersion?: string | null
  platform?: NodeJS.Platform
  arch?: string
  program?: string | null
  env?: NodeJS.ProcessEnv
  networkProxySettings?: NetworkProxySettings
  signal?: AbortSignal
  now?: () => number
  httpClient?: Pick<MainHttpClient, 'fetch' | 'fetchThroughProxy'>
  resolveCredential?: (
    target: LocalAccountRuntimeTarget
  ) => Promise<ResolvedAntigravityCloudCodeCredential>
  refreshCredential?: (
    credential: AntigravityNativeCredential
  ) => Promise<AntigravityNativeCredential | null>
  runCommand?: typeof runProcess
  ensureProxyFromEnvironment?: () => Promise<unknown>
}

export function resetAntigravityCloudCodeRefreshCooldownsForTest(): void {
  lastRefreshAttemptByKey.clear()
}

async function postCloudCodeJson(options: {
  client: Pick<MainHttpClient, 'fetch' | 'fetchThroughProxy'>
  networkProxySettings?: NetworkProxySettings
  ensureProxyFromEnvironment: () => Promise<unknown>
  url: string
  accessToken: string
  userAgent: string
  body: Record<string, unknown>
  signal?: AbortSignal
}): Promise<{ ok: true; payload: unknown } | { ok: false; status: number }> {
  const init: RequestInit = {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${options.accessToken}`,
      'Content-Type': 'application/json',
      'User-Agent': options.userAgent
    },
    body: JSON.stringify(options.body),
    redirect: 'error',
    signal: abortSignalWithTimeout(options.signal, CLOUDCODE_REQUEST_TIMEOUT_MS)
  }
  const proxy = normalizeProxyUrl(options.networkProxySettings?.httpProxyUrl)
  let response: Response
  if (proxy.ok && proxy.value && options.client.fetchThroughProxy && options.networkProxySettings) {
    response = await options.client.fetchThroughProxy(
      options.networkProxySettings,
      options.url,
      init
    )
  } else {
    await options.ensureProxyFromEnvironment()
    response = await options.client.fetch(options.url, init)
  }
  if (!response.ok) {
    await cancelUnreadResponseBody(response)
    return { ok: false, status: response.status }
  }
  return {
    ok: true,
    payload: await readFetchResponseJsonWithinLimit<unknown>(response, CLOUDCODE_MAX_RESPONSE_BYTES)
  }
}

export async function fetchAntigravityCloudCodeQuota(
  options: FetchAntigravityCloudCodeQuotaOptions
): Promise<AntigravityCloudCodeQuotaResult> {
  const now = options.now ?? Date.now
  if (options.signal?.aborted) {
    return { kind: 'cancelled' }
  }
  const resolveCredential =
    options.resolveCredential ??
    ((target) => resolveDefaultPromptFreeAntigravityCredential(target, now))
  const resolved = await resolveCredential(options.target)
  if (options.signal?.aborted) {
    return { kind: 'cancelled' }
  }
  if (resolved.kind === 'vault-account-required') {
    return { kind: 'vault-account-required' }
  }
  if (resolved.kind === 'missing-credentials') {
    return {
      kind: 'error',
      failureKind: 'missing-credentials',
      message:
        'Antigravity usage is not available. Sign in with `agy` to report this account’s quota.'
    }
  }

  let credential = resolved.credential
  let attemptedRefresh = false
  const cooldownKey = `${options.target.runtime}:${options.target.wslDistro ?? 'host'}:${resolved.accountId ?? 'native'}`

  const tryRefresh = async (): Promise<boolean> => {
    if (attemptedRefresh || !credential.refreshToken || options.signal?.aborted) {
      return false
    }
    const nowMs = now()
    const previous = lastRefreshAttemptByKey.get(cooldownKey)
    if (previous !== undefined && nowMs - previous < REFRESH_COOLDOWN_MS) {
      return false
    }
    attemptedRefresh = true
    lastRefreshAttemptByKey.set(cooldownKey, nowMs)
    const refreshed = options.refreshCredential
      ? await options.refreshCredential(credential)
      : options.program && options.env
        ? await refreshAntigravityCredentialViaIsolatedCli({
            credential,
            program: options.program,
            env: options.env,
            networkProxySettings: options.networkProxySettings,
            runCommand: options.runCommand,
            signal: options.signal
          })
        : null
    if (!refreshed) {
      return false
    }
    credential = refreshed
    await resolved.persistRefreshed?.(refreshed).catch(() => undefined)
    return true
  }

  if (
    credential.accessTokenExpiresAt !== null &&
    credential.accessTokenExpiresAt <= now() + TOKEN_EXPIRY_SKEW_MS
  ) {
    await tryRefresh()
    if (options.signal?.aborted) {
      return { kind: 'cancelled' }
    }
  }

  const client = options.httpClient ?? getMainHttpClient()
  const ensureProxyFromEnvironment =
    options.ensureProxyFromEnvironment ?? ensureElectronProxyFromEnvironment

  const postWithAuthRetry = async (url: string, body: Record<string, unknown>) => {
    const request = () =>
      postCloudCodeJson({
        client,
        networkProxySettings: options.networkProxySettings,
        ensureProxyFromEnvironment,
        url,
        accessToken: credential.accessToken,
        userAgent: buildAntigravityCloudCodeUserAgent({
          cliVersion: options.cliVersion,
          platform: options.platform,
          arch: options.arch,
          authMethod: credential.authMethod
        }),
        body,
        signal: options.signal
      })
    const first = await request()
    return !first.ok && first.status === 401 && (await tryRefresh()) ? request() : first
  }

  try {
    const loadResult = await postWithAuthRetry(LOAD_CODE_ASSIST_URL, {
      metadata: { ideType: 'ANTIGRAVITY' }
    })
    if (options.signal?.aborted) {
      return { kind: 'cancelled' }
    }
    if (!loadResult.ok) {
      return {
        kind: 'error',
        statusCode: loadResult.status,
        ...classifyCloudCodeHttpError(loadResult.status)
      }
    }
    const project = extractCloudCodeProject(loadResult.payload)
    const quotaResult = await postWithAuthRetry(
      RETRIEVE_USER_QUOTA_SUMMARY_URL,
      project ? { project } : {}
    )
    if (options.signal?.aborted) {
      return { kind: 'cancelled' }
    }
    if (!quotaResult.ok) {
      return {
        kind: 'error',
        statusCode: quotaResult.status,
        ...classifyCloudCodeHttpError(quotaResult.status)
      }
    }
    const reading = parseCloudCodeQuotaSummary(quotaResult.payload)
    if (!reading) {
      return {
        kind: 'error',
        failureKind: 'parse',
        message: 'Antigravity direct quota API returned an unrecognized quota payload.'
      }
    }
    return {
      kind: 'ok',
      reading,
      credentialSource: resolved.credentialSource,
      ...(resolved.accountId || resolved.email
        ? { account: { id: resolved.accountId, email: resolved.email } }
        : {})
    }
  } catch {
    return options.signal?.aborted
      ? { kind: 'cancelled' }
      : {
          kind: 'error',
          failureKind: 'network',
          message:
            'Antigravity direct quota request could not reach daily-cloudcode-pa.googleapis.com.'
        }
  }
}
