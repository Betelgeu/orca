import { chmod, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { expect, it } from 'vitest'
import type { runProcess } from '@orca/process-host'
import { fetchAntigravityRateLimits } from './antigravity-usage-fetcher'
import { parseMacosGoProxyOutput } from './antigravity-macos-system-proxy'
import { ANTIGRAVITY_SIGN_IN_HOLD_RETRY_AT_MS } from './antigravity-usage-command'

const hostProbe = {
  resolveEnvironment: async () => ({ PATH: '/usr/bin', NO_PROXY: 'corp.internal' }),
  resolveMacosSystemProxy: async () => null,
  checkCredentialPresence: async () => 'present' as const,
  platform: 'darwin' as const,
  now: () => 1_700_000_000_000
}

it('parses grouped agy /usage envelopes and forwards Settings proxy env', async () => {
  const spawnedEnvs: (NodeJS.ProcessEnv | undefined)[] = []
  const runCommand: typeof runProcess = async (spec) => {
    spawnedEnvs.push(spec.env)
    if (spec.args?.[0] === '--version') {
      return { code: 0, signal: null, stdout: '1.5.15\n', stderr: '', timedOut: false }
    }
    const envelope = JSON.stringify({
      status: 'SUCCESS',
      command: {
        name: 'usage',
        data: {
          groups: [
            {
              name: 'Gemini models',
              buckets: [
                {
                  id: 'gemini-weekly',
                  name: 'Weekly Limit Remaining',
                  window: 'weekly',
                  remaining_fraction: 0.66,
                  reset_time: '2026-12-07T00:00:00Z',
                  disabled: false
                }
              ]
            }
          ]
        }
      }
    })
    return { code: 0, signal: null, stdout: `${envelope}\n`, stderr: '', timedOut: false }
  }

  const limits = await fetchAntigravityRateLimits({
    ...hostProbe,
    runCommand,
    resolveCommand: async () => '/usr/local/bin/agy',
    networkProxySettings: {
      httpProxyUrl: 'http://proxy.example:3128',
      httpProxyBypassRules: 'localhost'
    }
  })

  expect(limits.status).toBe('ok')
  expect(limits.weekly?.usedPercent).toBe(34)
  expect(limits.buckets).toEqual([
    expect.objectContaining({ name: 'Gemini models', group: 'Gemini models', usedPercent: 34 })
  ])
  const usageEnv = spawnedEnvs.at(-1)
  expect(usageEnv?.HTTPS_PROXY).toBe('http://proxy.example:3128')
  expect(usageEnv?.NO_PROXY).toBe('corp.internal,localhost')
  expect(usageEnv?.AGY_CLI_DISABLE_AUTO_UPDATE).toBe('true')
})

it('holds automated polling when agy triggers interactive sign-in', async () => {
  const runCommand: typeof runProcess = async (spec) => {
    if (spec.args?.[0] === '--version') {
      return { code: 0, signal: null, stdout: '1.5.15\n', stderr: '', timedOut: false }
    }
    return {
      code: 1,
      signal: null,
      stdout: '',
      stderr: 'Authentication required. Please visit the URL https://example.com',
      timedOut: false
    }
  }

  const limits = await fetchAntigravityRateLimits({
    ...hostProbe,
    runCommand,
    resolveCommand: async () => '/usr/local/bin/agy'
  })

  expect(limits.status).toBe('unavailable')
  expect(limits.usageMetadata?.retryAtMs).toBe(ANTIGRAVITY_SIGN_IN_HOLD_RETRY_AT_MS)
})

it('spawns nothing when agy is not on PATH', async () => {
  const spawned: string[] = []
  const limits = await fetchAntigravityRateLimits({
    ...hostProbe,
    runCommand: async (spec) => {
      spawned.push(spec.program)
      return { code: 0, signal: null, stdout: '', stderr: '', timedOut: false }
    },
    resolveCommand: async () => null
  })

  expect(spawned).toEqual([])
  expect(limits.status).toBe('unavailable')
  expect(limits.usageMetadata?.failureKind).toBe('cli-unavailable')
})

function okUsageEnvelope(remainingFraction = 0.5): string {
  return JSON.stringify({
    status: 'SUCCESS',
    command: {
      name: 'usage',
      data: {
        groups: [
          {
            name: 'Gemini models',
            buckets: [
              {
                id: 'gemini-weekly',
                name: 'Weekly Limit Remaining',
                window: 'weekly',
                remaining_fraction: remainingFraction,
                reset_time: '2026-12-07T00:00:00Z',
                disabled: false
              }
            ]
          }
        ]
      }
    }
  })
}

it('discovers native Windows agy in LOCALAPPDATA when absent from PATH and scrubs lowercase updater env', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'agy-win-discovery-'))
  try {
    const emptyBin = path.join(root, 'empty-bin')
    const localAppData = path.join(root, 'LocalAppData')
    const agyBinDir = path.join(localAppData, 'agy', 'bin')
    const agyExe = path.join(agyBinDir, 'agy.exe')
    await mkdir(emptyBin, { recursive: true })
    await mkdir(agyBinDir, { recursive: true })
    await writeFile(agyExe, '')

    const spawned: { program: string; env?: NodeJS.ProcessEnv }[] = []
    const limits = await fetchAntigravityRateLimits({
      platform: 'win32',
      now: () => 1_700_000_000_000,
      checkCredentialPresence: async () => 'present',
      resolveEnvironment: async () => ({
        Path: emptyBin,
        LOCALAPPDATA: localAppData,
        USERPROFILE: path.join(root, 'Profile'),
        PATHEXT: '.exe;.cmd',
        agy_cli_disable_auto_update: 'false'
      }),
      runCommand: async (spec) => {
        spawned.push({ program: spec.program, env: spec.env })
        if (spec.args?.[0] === '--version') {
          return { code: 0, signal: null, stdout: '1.5.15\n', stderr: '', timedOut: false }
        }
        return {
          code: 0,
          signal: null,
          stdout: `${okUsageEnvelope(0.75)}\n`,
          stderr: '',
          timedOut: false
        }
      }
    })

    expect(limits.status).toBe('ok')
    expect(limits.weekly?.usedPercent).toBe(25)
    expect(spawned.map((entry) => entry.program)).toEqual([agyExe, agyExe])
    const env = spawned.at(-1)?.env
    expect(env?.AGY_CLI_DISABLE_AUTO_UPDATE).toBe('true')
    expect(env && 'agy_cli_disable_auto_update' in env).toBe(false)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

it('caches verified host agy --version by binary fingerprint and re-probes when replaced', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'agy-version-cache-'))
  try {
    const agyPath = path.join(root, 'agy')
    await writeFile(agyPath, '#!/bin/sh\necho 1.5.15\n')
    await chmod(agyPath, 0o755)

    const invokedArgs: string[][] = []
    let reportedVersion = '1.5.15\n'
    const runCommand: typeof runProcess = async (spec) => {
      invokedArgs.push([...(spec.args ?? [])])
      if (spec.args?.[0] === '--version') {
        return { code: 0, signal: null, stdout: reportedVersion, stderr: '', timedOut: false }
      }
      return {
        code: 0,
        signal: null,
        stdout: `${okUsageEnvelope(0.6)}\n`,
        stderr: '',
        timedOut: false
      }
    }

    const first = await fetchAntigravityRateLimits({
      ...hostProbe,
      runCommand,
      resolveCommand: async () => agyPath
    })
    const second = await fetchAntigravityRateLimits({
      ...hostProbe,
      runCommand,
      resolveCommand: async () => agyPath
    })

    expect(first.status).toBe('ok')
    expect(second.status).toBe('ok')
    // Second read skips --version while the binary on disk is unchanged.
    expect(invokedArgs.filter((args) => args[0] === '--version')).toHaveLength(1)

    // Replacing the binary changes its stat fingerprint and triggers a fresh version check.
    reportedVersion = '1.0.0\n'
    await writeFile(agyPath, '#!/bin/sh\necho 1.0.0 # replaced binary\n')
    const afterReplace = await fetchAntigravityRateLimits({
      ...hostProbe,
      runCommand,
      resolveCommand: async () => agyPath
    })
    expect(invokedArgs.filter((args) => args[0] === '--version')).toHaveLength(2)
    expect(afterReplace.status).toBe('unavailable')
    expect(afterReplace.usageMetadata?.failureKind).toBe('usage-unavailable')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

it('skips spawning agy on a signed-out host and resumes once a credential file appears', async () => {
  const home = await mkdtemp(path.join(tmpdir(), 'agy-signed-out-home-'))
  try {
    const spawned: string[][] = []
    const runCommand: typeof runProcess = async (spec) => {
      spawned.push([...(spec.args ?? [])])
      if (spec.args?.[0] === '--version') {
        return { code: 0, signal: null, stdout: '1.5.15\n', stderr: '', timedOut: false }
      }
      return {
        code: 0,
        signal: null,
        stdout: `${okUsageEnvelope(0.66)}\n`,
        stderr: '',
        timedOut: false
      }
    }
    const env = {
      PATH: '/usr/bin',
      HOME: home,
      USERPROFILE: home,
      SSH_CONNECTION: '127.0.0.1 1 127.0.0.1 22'
    }

    const signedOut = await fetchAntigravityRateLimits({
      platform: process.platform,
      now: () => 1_700_000_000_000,
      resolveEnvironment: async () => env,
      resolveCommand: async () => '/usr/local/bin/agy',
      runCommand
    })

    expect(spawned).toEqual([])
    expect(signedOut.status).toBe('unavailable')
    expect(signedOut.usageMetadata?.failureKind).toBe('missing-credentials')

    // A stale keyring-fallback marker without an actual token file must still not spawn agy.
    const cacheDir = path.join(home, '.gemini', 'antigravity-cli', 'cache')
    await mkdir(cacheDir, { recursive: true })
    await writeFile(path.join(cacheDir, 'antigravity-keyring-unavailable'), '')
    const markerOnly = await fetchAntigravityRateLimits({
      platform: process.platform,
      now: () => 1_700_000_000_000,
      resolveEnvironment: async () => env,
      resolveCommand: async () => '/usr/local/bin/agy',
      runCommand
    })
    expect(spawned).toEqual([])
    expect(markerOnly.status).toBe('unavailable')
    expect(markerOnly.usageMetadata?.failureKind).toBe('missing-credentials')

    const tokenDir = path.join(home, '.gemini', 'antigravity-cli')
    await mkdir(tokenDir, { recursive: true })
    await writeFile(path.join(tokenDir, 'antigravity-oauth-token'), '{}')

    const signedIn = await fetchAntigravityRateLimits({
      platform: process.platform,
      now: () => 1_700_000_000_000,
      resolveEnvironment: async () => env,
      resolveCommand: async () => '/usr/local/bin/agy',
      runCommand
    })

    expect(signedIn.status).toBe('ok')
    expect(signedIn.weekly?.usedPercent).toBe(34)
    expect(spawned.some((args) => args.includes('/usage'))).toBe(true)
  } finally {
    await rm(home, { recursive: true, force: true })
  }
})

it('skips spawning agy when the host keyring is locked or a WSL distro has no stored login', async () => {
  const hostSpawned: string[][] = []
  const locked = await fetchAntigravityRateLimits({
    ...hostProbe,
    checkCredentialPresence: async () => 'locked',
    resolveCommand: async () => '/usr/local/bin/agy',
    runCommand: async (spec) => {
      hostSpawned.push([...(spec.args ?? [])])
      return { code: 0, signal: null, stdout: '', stderr: '', timedOut: false }
    }
  })

  expect(hostSpawned).toEqual([])
  expect(locked.status).toBe('unavailable')
  expect(locked.usageMetadata?.failureKind).toBe('keychain-unavailable')

  const wslScripts: string[] = []
  const wslLoginPaths: string[] = []
  const wslTimeouts: (number | undefined)[] = []
  const wslPrograms: (string | undefined)[] = []
  const wslSignedOut = await fetchAntigravityRateLimits({
    target: { runtime: 'wsl', wslDistro: 'Ubuntu' },
    now: () => 1_700_000_000_000,
    isWslDistroRunning: async () => true,
    runWslCommand: async (spec) => {
      wslPrograms.push(spec.program)
      wslLoginPaths.push(spec.loginPath)
      wslTimeouts.push(spec.timeoutMs)
      if (spec.script) {
        wslScripts.push(spec.script)
        return { environmentResolved: true, code: 1, stdout: '', stderr: '', timedOut: false }
      }
      return {
        environmentResolved: true,
        code: 0,
        stdout: `${okUsageEnvelope(0.5)}\n`,
        stderr: '',
        timedOut: false
      }
    }
  })

  expect(wslPrograms).toEqual([undefined])
  expect(wslLoginPaths).toEqual(['preferred'])
  // At least 8s gives wsl-runner the full 4s login-env probe budget matching `agy -p /usage`.
  expect(wslTimeouts[0]).toBeGreaterThanOrEqual(8_000)
  expect(wslScripts).toHaveLength(1)
  expect(wslScripts[0]).toContain('antigravity-oauth-token')
  expect(wslScripts[0]).not.toContain('antigravity-keyring-unavailable')
  expect(wslSignedOut.status).toBe('unavailable')
  expect(wslSignedOut.usageMetadata?.failureKind).toBe('missing-credentials')

  // Unresolved login HOME must fail closed on both exit 0 and exit 1 without spawning `agy` or falsely reporting signed-out.
  for (const code of [0, 1]) {
    const programs: (string | undefined)[] = []
    const unresolved = await fetchAntigravityRateLimits({
      target: { runtime: 'wsl', wslDistro: 'Ubuntu' },
      now: () => 1_700_000_000_000,
      isWslDistroRunning: async () => true,
      runWslCommand: async (spec) => {
        programs.push(spec.program)
        expect(spec.loginPath).toBe('preferred')
        return { environmentResolved: false, code, stdout: '', stderr: '', timedOut: false }
      }
    })
    expect(programs).toEqual([undefined])
    expect(unresolved.status).toBe('error')
    expect(unresolved.usageMetadata?.failureKind).toBe('cli-unavailable')
    expect(unresolved.error).toContain('login environment')
  }
})

it('parses macOS scutil --proxy output and injects system proxy env into agy when no proxy is configured', async () => {
  const parsed = parseMacosGoProxyOutput(`<dictionary> {
  ExceptionsList : <array> {
    0 : *zhihu.com
    1 : localhost
    2 : *.local
    3 : 127.*
    4 : 192.168.*
  }
  HTTPEnable : 1
  HTTPPort : 7890
  HTTPProxy : 127.0.0.1
  HTTPSEnable : 1
  HTTPSPort : 7890
  HTTPSProxy : 127.0.0.1
  SOCKSEnable : 1
  SOCKSPort : 7890
  SOCKSProxy : 127.0.0.1
}`)
  expect(parsed).toEqual({
    httpProxy: 'http://127.0.0.1:7890',
    httpsProxy: 'http://127.0.0.1:7890',
    noProxy: ['.zhihu.com', 'localhost', '.local', '127.0.0.0/8', '192.168.0.0/16']
  })

  const spawnedEnvs: (NodeJS.ProcessEnv | undefined)[] = []
  const limits = await fetchAntigravityRateLimits({
    ...hostProbe,
    resolveMacosSystemProxy: async () => parsed,
    resolveCommand: async () => '/usr/local/bin/agy',
    runCommand: async (spec) => {
      spawnedEnvs.push(spec.env)
      if (spec.args?.[0] === '--version') {
        return { code: 0, signal: null, stdout: '1.5.22\n', stderr: '', timedOut: false }
      }
      return {
        code: 0,
        signal: null,
        stdout: `${okUsageEnvelope(0.8)}\n`,
        stderr: '',
        timedOut: false
      }
    }
  })

  expect(limits.status).toBe('ok')
  expect(limits.weekly?.usedPercent).toBe(20)
  const usageEnv = spawnedEnvs.at(-1)
  expect(usageEnv?.HTTP_PROXY).toBe('http://127.0.0.1:7890')
  expect(usageEnv?.HTTPS_PROXY).toBe('http://127.0.0.1:7890')
  expect(usageEnv?.NO_PROXY).toContain('corp.internal')
  expect(usageEnv?.NO_PROXY).toContain('127.0.0.0/8')
  expect(usageEnv?.NO_PROXY).toContain('.local')
})

it('falls back to direct Cloud Code quota when agy -p /usage fails with location ineligibility', async () => {
  const eligibilityEnvelope = JSON.stringify({
    conversation_id: '',
    status: 'ERROR',
    response: '',
    error:
      'Eligibility check failed: Your current account is not eligible for Antigravity, because it is not currently available in your location.'
  })
  const fallbackCalls: { cliVersion?: string | null; program?: string | null }[] = []

  const limits = await fetchAntigravityRateLimits({
    ...hostProbe,
    resolveCommand: async () => '/usr/local/bin/agy',
    runCommand: async (spec) => {
      if (spec.args?.[0] === '--version') {
        return { code: 0, signal: null, stdout: '1.5.22\n', stderr: '', timedOut: false }
      }
      return {
        code: 1,
        signal: null,
        stdout: `${eligibilityEnvelope}\n`,
        stderr:
          'error: Eligibility check failed: Your current account is not eligible for Antigravity, because it is not currently available in your location.\n',
        timedOut: false
      }
    },
    fetchCloudCodeQuota: async (opts) => {
      fallbackCalls.push({ cliVersion: opts.cliVersion, program: opts.program })
      return {
        kind: 'ok',
        credentialSource: 'antigravity-vault',
        account: { id: 'acct-1', email: 'user@example.com' },
        reading: {
          session: {
            usedPercent: 10,
            windowMinutes: 300,
            resetsAt: Date.parse('2026-12-04T06:02:00Z'),
            resetDescription: null
          },
          weekly: {
            usedPercent: 23,
            windowMinutes: 10_080,
            resetsAt: Date.parse('2026-12-09T10:55:18Z'),
            resetDescription: null
          },
          buckets: [
            {
              id: 'gemini-weekly',
              name: 'Gemini Models · Weekly',
              group: 'Gemini Models',
              windowName: 'Weekly Limit Remaining',
              usedPercent: 23,
              windowMinutes: 10_080,
              resetsAt: Date.parse('2026-12-09T10:55:18Z'),
              resetDescription: null
            }
          ],
          description: null
        }
      }
    }
  })

  expect(fallbackCalls).toEqual([{ cliVersion: '1.5.22', program: '/usr/local/bin/agy' }])
  expect(limits.status).toBe('ok')
  expect(limits.error).toBeNull()
  expect(limits.session?.usedPercent).toBe(10)
  expect(limits.weekly?.usedPercent).toBe(23)
  expect(limits.usageMetadata).toMatchObject({
    source: 'oauth',
    attemptedSources: ['cli', 'oauth'],
    lastSuccessfulSource: 'oauth',
    credentialSource: 'antigravity-vault',
    account: { id: 'acct-1', email: 'user@example.com' }
  })
})

it('surfaces vault-account-required hint when fallback cannot read a token without prompting and never masks unrelated errors', async () => {
  const eligibilityEnvelope = JSON.stringify({
    status: 'ERROR',
    error: 'Eligibility check failed: not currently available in your location.'
  })
  const vaultMissing = await fetchAntigravityRateLimits({
    ...hostProbe,
    resolveCommand: async () => '/usr/local/bin/agy',
    runCommand: async (spec) =>
      spec.args?.[0] === '--version'
        ? { code: 0, signal: null, stdout: '1.5.22\n', stderr: '', timedOut: false }
        : {
            code: 1,
            signal: null,
            stdout: `${eligibilityEnvelope}\n`,
            stderr: '',
            timedOut: false
          },
    fetchCloudCodeQuota: async () => ({ kind: 'vault-account-required' })
  })

  expect(vaultMissing.status).toBe('unavailable')
  expect(vaultMissing.usageMetadata).toMatchObject({
    source: 'oauth',
    attemptedSources: ['cli', 'oauth'],
    failureKind: 'keychain-unavailable',
    credentialSource: 'antigravity-vault-missing'
  })

  let unrelatedFallbackCalled = false
  const unrelatedError = await fetchAntigravityRateLimits({
    ...hostProbe,
    resolveCommand: async () => '/usr/local/bin/agy',
    runCommand: async (spec) =>
      spec.args?.[0] === '--version'
        ? { code: 0, signal: null, stdout: '1.5.22\n', stderr: '', timedOut: false }
        : {
            code: 1,
            signal: null,
            stdout: `${JSON.stringify({ status: 'ERROR', error: 'unexpected backend failure' })}\n`,
            stderr: '',
            timedOut: false
          },
    fetchCloudCodeQuota: async () => {
      unrelatedFallbackCalled = true
      return { kind: 'vault-account-required' }
    }
  })

  expect(unrelatedFallbackCalled).toBe(false)
  expect(unrelatedError.status).toBe('error')
  expect(unrelatedError.usageMetadata?.attemptedSources).toEqual(['cli'])
  expect(unrelatedError.error).toContain('unexpected backend failure')
})
