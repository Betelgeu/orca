import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { runProcess } from '@orca/process-host'
import {
  parseAntigravityNativeCredential,
  type AntigravityNativeCredential
} from '../../../antigravity/native-credential-codec'
import type { AntigravityAccountVault } from '../../../antigravity/native-account-store'
import { resolveAntigravityLogin } from '../../../antigravity/native-account-match'
import type { AntigravityPromptFreeCredentialDeps } from './antigravity-cloudcode-credential'
import {
  buildAntigravityCloudCodeUserAgent,
  extractCloudCodeProject,
  fetchAntigravityCloudCodeQuota,
  parseCloudCodeQuotaSummary,
  refreshAntigravityCredentialViaIsolatedCli,
  resetAntigravityCloudCodeRefreshCooldownsForTest,
  resolvePromptFreeAntigravityCredentialFromDeps
} from './antigravity-cloudcode-quota'

function makeCredential(options: {
  accessToken?: string
  refreshToken?: string | null
  expiry?: string
  authMethod?: string
}): AntigravityNativeCredential {
  const payload = {
    auth_method: options.authMethod ?? 'consumer',
    token: {
      access_token: options.accessToken ?? 'test-access-token',
      ...(options.refreshToken === null
        ? {}
        : { refresh_token: options.refreshToken ?? 'test-refresh-token' }),
      ...(options.expiry ? { expiry: options.expiry } : {})
    }
  }
  return parseAntigravityNativeCredential(JSON.stringify(payload))
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' }
  })
}

const SAMPLE_QUOTA_RESPONSE = {
  groups: [
    {
      displayName: 'Gemini Models',
      buckets: [
        {
          bucketId: 'gemini-weekly',
          displayName: 'Weekly Limit Remaining',
          window: 'weekly',
          remainingFraction: 0.7666,
          resetTime: '2026-12-09T10:55:18Z',
          disabled: false
        },
        {
          bucketId: 'gemini-5h',
          displayName: 'Five Hour Limit Remaining',
          window: '5h',
          remainingFraction: 0.9003,
          resetTime: '2026-12-04T06:02:00Z',
          disabled: false
        },
        {
          bucketId: 'gemini-disabled',
          displayName: 'Disabled Pool',
          window: 'weekly',
          remainingFraction: 1,
          disabled: true
        }
      ]
    },
    {
      displayName: 'Claude and GPT models',
      buckets: [
        {
          bucketId: '3p-weekly',
          displayName: 'Weekly Limit Remaining',
          window: 'weekly',
          remainingFraction: 1
        },
        {
          bucketId: '3p-5h',
          displayName: 'Five Hour Limit Remaining',
          window: '5h',
          remainingFraction: 1
        }
      ]
    }
  ],
  description: 'Shared pool summary'
}

beforeEach(() => {
  resetAntigravityCloudCodeRefreshCooldownsForTest()
})

describe('parseCloudCodeQuotaSummary and extractCloudCodeProject', () => {
  it('rejects an incomplete Gemini pool instead of reporting the unused third-party pool as the account quota', () => {
    const incomplete = {
      groups: [
        {
          displayName: 'Gemini Models',
          buckets: [{ bucketId: 'gemini-weekly', window: 'weekly' }]
        },
        SAMPLE_QUOTA_RESPONSE.groups[1]
      ]
    }
    expect(parseCloudCodeQuotaSummary(incomplete)).toBeNull()
  })

  it('parses 5h, weekly, daily, and multi-group buckets while ignoring disabled pools and clamping bounds', () => {
    const reading = parseCloudCodeQuotaSummary(SAMPLE_QUOTA_RESPONSE)
    expect(reading).not.toBeNull()
    expect(reading?.session).toEqual({
      usedPercent: 10,
      windowMinutes: 300,
      resetsAt: Date.parse('2026-12-04T06:02:00Z'),
      resetDescription: null
    })
    expect(reading?.weekly).toEqual({
      usedPercent: 23,
      windowMinutes: 10_080,
      resetsAt: Date.parse('2026-12-09T10:55:18Z'),
      resetDescription: null
    })
    expect(reading?.buckets.map((bucket) => bucket.id)).toEqual([
      'gemini-weekly',
      'gemini-5h',
      '3p-weekly',
      '3p-5h'
    ])
    expect(reading?.buckets[0]).toMatchObject({
      id: 'gemini-weekly',
      name: 'Gemini Models · Weekly',
      group: 'Gemini Models',
      usedPercent: 23,
      windowMinutes: 10_080
    })
    expect(reading?.buckets[2]).toMatchObject({
      id: '3p-weekly',
      usedPercent: 0,
      resetsAt: null
    })

    const bounded = parseCloudCodeQuotaSummary({
      groups: [
        {
          displayName: 'Edge Pool',
          buckets: [
            {
              bucketId: 'daily-over',
              displayName: 'Daily Limit Remaining',
              window: 'daily',
              remainingFraction: -0.25
            },
            {
              bucketId: 'weekly-over',
              displayName: 'Weekly Limit Remaining',
              window: 'weekly',
              remainingFraction: 1.5
            }
          ]
        }
      ]
    })
    expect(bounded?.buckets[0]).toMatchObject({
      id: 'daily-over',
      usedPercent: 100,
      windowMinutes: 1_440
    })
    expect(bounded?.buckets[1]).toMatchObject({
      id: 'weekly-over',
      usedPercent: 0,
      windowMinutes: 10_080
    })
  })

  it('extracts cloudaicompanionProject cleanly even when ineligibleTiers is present', () => {
    expect(
      extractCloudCodeProject({
        cloudaicompanionProject: 'proj-alpha-123',
        ineligibleTiers: [{ reasonCode: 'UNSUPPORTED_LOCATION' }]
      })
    ).toBe('proj-alpha-123')
    expect(extractCloudCodeProject({ cloudaicompanionProject: { id: 'proj-obj-456' } })).toBe(
      'proj-obj-456'
    )
    expect(
      extractCloudCodeProject({ ineligibleTiers: [{ reasonCode: 'UNSUPPORTED_LOCATION' }] })
    ).toBeNull()
  })

  it('formats User-Agent matching agy CLI format', () => {
    expect(
      buildAntigravityCloudCodeUserAgent({
        cliVersion: '1.5.22',
        platform: 'darwin',
        arch: 'arm64',
        authMethod: 'consumer'
      })
    ).toBe('antigravity/cli/1.5.22 (os_type=darwin; arch=arm64; auth_method=consumer)')
    expect(
      buildAntigravityCloudCodeUserAgent({
        cliVersion: null,
        platform: 'win32',
        arch: 'x64',
        authMethod: ''
      })
    ).toBe('antigravity/cli/1.5.22 (os_type=windows; arch=amd64; auth_method=consumer)')
  })
})

describe('fetchAntigravityCloudCodeQuota', () => {
  it('calls loadCodeAssist then retrieveUserQuotaSummary with project and CLI User-Agent', async () => {
    const requests: { url: string; auth: string | null; ua: string | null; body: unknown }[] = []
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      const headers = new Headers(init?.headers)
      requests.push({
        url,
        auth: headers.get('authorization'),
        ua: headers.get('user-agent'),
        body: init?.body ? JSON.parse(String(init.body)) : null
      })
      if (url.endsWith(':loadCodeAssist')) {
        return jsonResponse({
          cloudaicompanionProject: 'test-project-id',
          ineligibleTiers: [{ reasonCode: 'UNSUPPORTED_LOCATION' }]
        })
      }
      return jsonResponse(SAMPLE_QUOTA_RESPONSE)
    })

    const result = await fetchAntigravityCloudCodeQuota({
      target: { runtime: 'host', wslDistro: null },
      cliVersion: '1.5.22',
      platform: 'darwin',
      arch: 'arm64',
      now: () => Date.parse('2026-12-04T02:00:00Z'),
      ensureProxyFromEnvironment: async () => {},
      httpClient: { fetch: fetchMock },
      resolveCredential: async () => ({
        kind: 'credential',
        credential: makeCredential({
          accessToken: 'fresh-tok',
          expiry: '2026-12-04T03:00:00Z'
        }),
        credentialSource: 'antigravity-vault',
        accountId: 'acct-1',
        email: 'user@example.com'
      })
    })

    expect(result.kind).toBe('ok')
    if (result.kind === 'ok') {
      expect(result.reading.session?.usedPercent).toBe(10)
      expect(result.reading.weekly?.usedPercent).toBe(23)
      expect(result.credentialSource).toBe('antigravity-vault')
      expect(result.account).toEqual({ id: 'acct-1', email: 'user@example.com' })
    }
    expect(requests).toEqual([
      {
        url: 'https://daily-cloudcode-pa.googleapis.com/v1internal:loadCodeAssist',
        auth: 'Bearer fresh-tok',
        ua: 'antigravity/cli/1.5.22 (os_type=darwin; arch=arm64; auth_method=consumer)',
        body: { metadata: { ideType: 'ANTIGRAVITY' } }
      },
      {
        url: 'https://daily-cloudcode-pa.googleapis.com/v1internal:retrieveUserQuotaSummary',
        auth: 'Bearer fresh-tok',
        ua: 'antigravity/cli/1.5.22 (os_type=darwin; arch=arm64; auth_method=consumer)',
        body: { project: 'test-project-id' }
      }
    ])
  })

  it('refreshes an expired token proactively, persists it to the vault, and respects refresh cooldown', async () => {
    const persisted: string[] = []
    let refreshCalls = 0
    const authHeaders: (string | null)[] = []
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      authHeaders.push(new Headers(init?.headers).get('authorization'))
      if (url.endsWith(':loadCodeAssist')) {
        return jsonResponse({ cloudaicompanionProject: 'proj-1' })
      }
      return jsonResponse(SAMPLE_QUOTA_RESPONSE)
    })

    const first = await fetchAntigravityCloudCodeQuota({
      target: { runtime: 'host', wslDistro: null },
      now: () => Date.parse('2026-12-04T02:00:00Z'),
      ensureProxyFromEnvironment: async () => {},
      httpClient: { fetch: fetchMock },
      resolveCredential: async () => ({
        kind: 'credential',
        credential: makeCredential({
          accessToken: 'expired-tok',
          expiry: '2026-12-04T01:00:00Z'
        }),
        credentialSource: 'antigravity-vault',
        accountId: 'acct-refresh',
        email: 'user@example.com',
        persistRefreshed: async (next) => {
          persisted.push(next.accessToken)
        }
      }),
      refreshCredential: async () => {
        refreshCalls += 1
        return makeCredential({
          accessToken: 'refreshed-tok',
          expiry: '2026-12-04T03:00:00Z'
        })
      }
    })

    expect(first.kind).toBe('ok')
    expect(refreshCalls).toBe(1)
    expect(persisted).toEqual(['refreshed-tok'])
    expect(authHeaders).toEqual(['Bearer refreshed-tok', 'Bearer refreshed-tok'])

    // Second call within 60s cooldown must not trigger another refresh even if token appears expired.
    const second = await fetchAntigravityCloudCodeQuota({
      target: { runtime: 'host', wslDistro: null },
      now: () => Date.parse('2026-12-04T02:00:30Z'),
      ensureProxyFromEnvironment: async () => {},
      httpClient: { fetch: vi.fn(async () => jsonResponse({}, 401)) },
      resolveCredential: async () => ({
        kind: 'credential',
        credential: makeCredential({
          accessToken: 'expired-tok',
          expiry: '2026-12-04T01:00:00Z'
        }),
        credentialSource: 'antigravity-vault',
        accountId: 'acct-refresh',
        email: 'user@example.com'
      }),
      refreshCredential: async () => {
        refreshCalls += 1
        return makeCredential({ accessToken: 'should-not-run' })
      }
    })

    expect(refreshCalls).toBe(1)
    expect(second).toMatchObject({ kind: 'error', failureKind: 'stale-token', statusCode: 401 })
  })

  it('retries once on HTTP 401 after refreshing and maps HTTP failures cleanly', async () => {
    let calls = 0
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      calls += 1
      const auth = new Headers(init?.headers).get('authorization')
      if (auth === 'Bearer old-tok') {
        return jsonResponse({ error: { code: 401 } }, 401)
      }
      if (url.endsWith(':loadCodeAssist')) {
        return jsonResponse({ cloudaicompanionProject: 'proj-retry' })
      }
      return jsonResponse(SAMPLE_QUOTA_RESPONSE)
    })

    const recovered = await fetchAntigravityCloudCodeQuota({
      target: { runtime: 'host', wslDistro: null },
      now: () => Date.parse('2026-12-04T02:00:00Z'),
      ensureProxyFromEnvironment: async () => {},
      httpClient: { fetch: fetchMock },
      resolveCredential: async () => ({
        kind: 'credential',
        credential: makeCredential({
          accessToken: 'old-tok',
          expiry: '2026-12-04T03:00:00Z'
        }),
        credentialSource: 'antigravity-vault',
        accountId: 'acct-401',
        email: 'user@example.com'
      }),
      refreshCredential: async () =>
        makeCredential({ accessToken: 'new-tok', expiry: '2026-12-04T04:00:00Z' })
    })

    expect(recovered.kind).toBe('ok')
    expect(calls).toBe(3)

    const rateLimited = await fetchAntigravityCloudCodeQuota({
      target: { runtime: 'host', wslDistro: null },
      now: () => Date.parse('2026-12-04T02:00:00Z'),
      ensureProxyFromEnvironment: async () => {},
      httpClient: {
        fetch: vi.fn(async (url: string) =>
          url.endsWith(':loadCodeAssist')
            ? jsonResponse({ cloudaicompanionProject: 'proj-1' })
            : jsonResponse({}, 429)
        )
      },
      resolveCredential: async () => ({
        kind: 'credential',
        credential: makeCredential({ expiry: '2026-12-04T03:00:00Z' }),
        credentialSource: 'antigravity-vault',
        accountId: 'acct-429',
        email: null
      })
    })
    expect(rateLimited).toMatchObject({
      kind: 'error',
      failureKind: 'rate-limited',
      statusCode: 429
    })
  })
})

describe('zero-prompt Keychain hygiene and isolated CLI refresh', () => {
  it('never calls backend.read() on macOS Keychain hosts and falls back to saved vault account or vault-account-required', async () => {
    const backendRead = vi.fn(async () => makeCredential({ accessToken: 'keychain-secret' }))
    const savedCred = makeCredential({ accessToken: 'vault-secret' })
    const makeDeps = (vault: AntigravityAccountVault, knownAccountId: string | null) =>
      ({
        store: {
          read: async () => vault,
          write: async () => {}
        },
        backend: {
          read: backendRead,
          readWithoutPrompt: async () => ({
            fingerprint: 'fp-new',
            stableFrom: 0,
            settled: true
          })
        },
        logins: {
          known: async () =>
            knownAccountId
              ? {
                  email: 'user@example.com',
                  subject: 'sub-1',
                  authMethod: 'consumer',
                  accountId: knownAccountId
                }
              : null
        },
        resolveLogin: resolveAntigravityLogin
      }) satisfies AntigravityPromptFreeCredentialDeps

    // Empty vault -> vault-account-required, zero Keychain secret reads.
    const emptyRes = await resolvePromptFreeAntigravityCredentialFromDeps(
      makeDeps({ accounts: [], selectedAccountId: null }, null),
      false
    )
    expect(emptyRes).toEqual({ kind: 'vault-account-required' })
    expect(backendRead).not.toHaveBeenCalled()

    // A single saved account is not proof of the current login after a fingerprint change.
    const singleVault: AntigravityAccountVault = {
      selectedAccountId: null,
      accounts: [
        {
          id: 'acct-only',
          email: 'user@example.com',
          subject: 'sub-1',
          authMethod: 'consumer',
          credentials: savedCred.contents,
          createdAt: 1,
          updatedAt: 1
        }
      ]
    }
    const singleRes = await resolvePromptFreeAntigravityCredentialFromDeps(
      makeDeps(singleVault, null),
      false
    )
    expect(singleRes).toEqual({ kind: 'vault-account-required' })
    expect(backendRead).not.toHaveBeenCalled()

    // Multiple accounts without verified match or selection -> vault-account-required (never guesses).
    const multiVault: AntigravityAccountVault = {
      selectedAccountId: null,
      accounts: [
        {
          id: 'acct-a',
          email: 'a@example.com',
          subject: 'sub-a',
          authMethod: 'consumer',
          credentials: savedCred.contents,
          createdAt: 1,
          updatedAt: 1
        },
        {
          id: 'acct-b',
          email: 'b@example.com',
          subject: 'sub-b',
          authMethod: 'consumer',
          credentials: savedCred.contents,
          createdAt: 2,
          updatedAt: 2
        }
      ]
    }
    const multiRes = await resolvePromptFreeAntigravityCredentialFromDeps(
      makeDeps(multiVault, null),
      false
    )
    expect(multiRes).toEqual({ kind: 'vault-account-required' })
    expect(backendRead).not.toHaveBeenCalled()

    const nativeDeps = makeDeps(multiVault, null)
    const ambiguous = await resolvePromptFreeAntigravityCredentialFromDeps(
      {
        ...nativeDeps,
        backend: {
          ...nativeDeps.backend,
          readWithoutPrompt: async () => ({ credential: savedCred })
        }
      },
      false
    )
    expect(ambiguous).toMatchObject({ kind: 'credential', accountId: null })
  })

  it('refreshes credentials in an isolated temp HOME with SSH_CONNECTION so Keychain is untouched', async () => {
    const expired = makeCredential({
      accessToken: 'stale-token',
      refreshToken: 'real-refresh',
      expiry: '2020-01-01T00:00:00Z'
    })
    const refreshedPayload = JSON.stringify({
      auth_method: 'consumer',
      token: {
        access_token: 'brand-new-token',
        refresh_token: 'real-refresh',
        expiry: '2026-12-04T04:00:00Z'
      }
    })

    let observedEnv: NodeJS.ProcessEnv | undefined
    const runCommand: typeof runProcess = async (spec) => {
      observedEnv = spec.env
      expect(spec.args).toEqual(['models'])
      const home = spec.env?.HOME
      expect(home).toBeTruthy()
      const tokenPath = join(home!, '.gemini', 'antigravity-cli', 'antigravity-oauth-token')
      const seeded = await readFile(tokenPath, 'utf8')
      expect(seeded).toBe(expired.contents)
      await writeFile(tokenPath, refreshedPayload, { mode: 0o600 })
      return { code: 0, signal: null, stdout: 'gemini-4-neon-high\n', stderr: '', timedOut: false }
    }

    const updated = await refreshAntigravityCredentialViaIsolatedCli({
      credential: expired,
      program: '/usr/local/bin/agy',
      env: { PATH: '/usr/bin', HTTPS_PROXY: 'http://127.0.0.1:7890' },
      runCommand
    })

    expect(updated?.accessToken).toBe('brand-new-token')
    expect(observedEnv?.SSH_CONNECTION).toBe('127.0.0.1 1 127.0.0.1 22')
    expect(observedEnv?.AGY_CLI_DISABLE_AUTO_UPDATE).toBe('true')
    expect(observedEnv?.HTTPS_PROXY).toBe('http://127.0.0.1:7890')
    expect(observedEnv?.HOME).toBe(observedEnv?.USERPROFILE)
  })
})
