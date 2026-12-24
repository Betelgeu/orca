import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runProcess } from '@orca/process-host'
import type { LocalAccountRuntimeTarget } from '../../../../shared/agent-accounts/local-account-runtime'
import { getAntigravityAccountService } from '../../../antigravity/native-account-host'
import type { AntigravityAccountService } from '../../../antigravity/native-account-service'
import type { AntigravityAccountVault } from '../../../antigravity/native-account-store'
import type { AntigravityUsageReadDeps } from '../../../antigravity/native-account-usage-reading'
import {
  parseAntigravityNativeCredential,
  resolveAntigravityLoginEmail,
  type AntigravityNativeCredential
} from '../../../antigravity/native-credential-codec'
import {
  ANTIGRAVITY_PROBE_ENV,
  ANTIGRAVITY_USAGE_PROXY_PROBE_URLS
} from './antigravity-usage-command'
import { resolveConfiguredOrSystemProxyEnv } from '../../../network/system-proxy-child-env'
import type { NetworkProxySettings } from '../../../../shared/network/network-proxy'

const REFRESH_TIMEOUT_MS = 15_000

export type AntigravityCloudCodeCredentialSource = 'antigravity-vault' | 'antigravity-native'

export type ResolvedAntigravityCloudCodeCredential =
  | {
      kind: 'credential'
      credential: AntigravityNativeCredential
      credentialSource: AntigravityCloudCodeCredentialSource
      accountId: string | null
      email: string | null
      persistRefreshed?: (refreshed: AntigravityNativeCredential) => Promise<void>
    }
  | { kind: 'vault-account-required' }
  | { kind: 'missing-credentials' }

export type AntigravityPromptFreeCredentialDeps = Pick<
  AntigravityUsageReadDeps,
  'store' | 'backend' | 'resolveLogin'
> & {
  logins: Pick<AntigravityUsageReadDeps['logins'], 'known'>
}

type PersistVaultCredential = (
  accountId: string,
  previousContents: string,
  refreshed: AntigravityNativeCredential
) => Promise<void>

function selectVaultAccountForKeychain(
  vault: AntigravityAccountVault,
  knownAccountId: string | null
) {
  // Selection is not proof of the current native login.
  return knownAccountId ? vault.accounts.find((entry) => entry.id === knownAccountId) : null
}

function parseSavedVaultAccount(
  saved: AntigravityAccountVault['accounts'][number],
  persistToVault?: PersistVaultCredential
): ResolvedAntigravityCloudCodeCredential | null {
  try {
    const credential = parseAntigravityNativeCredential(saved.credentials)
    return {
      kind: 'credential',
      credential,
      credentialSource: 'antigravity-vault',
      accountId: saved.id,
      email: resolveAntigravityLoginEmail(credential, saved),
      ...(persistToVault
        ? {
            persistRefreshed: (refreshed) =>
              persistToVault(saved.id, credential.contents, refreshed)
          }
        : {})
    }
  } catch {
    return null
  }
}

/** Reads an Antigravity OAuth credential without ever raising a macOS Keychain dialog. */
export async function resolvePromptFreeAntigravityCredentialFromDeps(
  deps: AntigravityPromptFreeCredentialDeps,
  persistVerified: boolean,
  persistToVault?: PersistVaultCredential
): Promise<ResolvedAntigravityCloudCodeCredential> {
  let vault: AntigravityAccountVault
  try {
    vault = await deps.store.read()
  } catch {
    vault = { accounts: [], selectedAccountId: null }
  }
  const projectNative = (
    credential: AntigravityNativeCredential | null
  ): ResolvedAntigravityCloudCodeCredential => {
    if (!credential) {
      return { kind: 'missing-credentials' }
    }
    const resolved = deps.resolveLogin(vault.accounts, credential)
    const matched = resolved.status === 'match' ? resolved.account : undefined
    return {
      kind: 'credential',
      credential,
      credentialSource: 'antigravity-native',
      accountId: matched?.id ?? null,
      email: resolveAntigravityLoginEmail(credential, matched)
    }
  }

  // Never call backend.read() when readWithoutPrompt exists (macOS Keychain would prompt).
  if (deps.backend.readWithoutPrompt) {
    const quiet = await deps.backend.readWithoutPrompt().catch(() => undefined)
    if (!quiet) {
      return { kind: 'vault-account-required' }
    }
    if ('credential' in quiet) {
      return projectNative(quiet.credential)
    }
    if (!quiet.settled) {
      return { kind: 'vault-account-required' }
    }
    const known = await deps.logins.known(
      vault,
      quiet.fingerprint,
      persistVerified,
      quiet.createdAt
    )
    const saved = selectVaultAccountForKeychain(vault, known?.accountId ?? null)
    return (
      (saved && parseSavedVaultAccount(saved, persistToVault)) || {
        kind: 'vault-account-required'
      }
    )
  }

  const read = deps.backend.readForUsage ?? deps.backend.read
  return projectNative(await read.call(deps.backend).catch(() => null))
}

async function persistRefreshedVaultCredential(
  service: AntigravityAccountService,
  accountId: string,
  previousContents: string,
  refreshed: AntigravityNativeCredential,
  now: () => number
): Promise<void> {
  await service
    .runPromptFreeUsageOp(async (deps) => {
      const write = async (): Promise<void> => {
        const vault = await deps.store.read()
        const resolved = deps.resolveLogin(vault.accounts, refreshed)
        if (resolved.status !== 'match' || !resolved.strong || resolved.account.id !== accountId) {
          return
        }
        const saved = resolved.account
        if (saved.credentials !== previousContents || saved.credentials === refreshed.contents) {
          return
        }
        saved.credentials = refreshed.contents
        saved.updatedAt = now()
        await deps.store.write(vault)
      }
      await (deps.withVaultWrite ? deps.withVaultWrite(write) : write())
    }, 'skip')
    .catch(() => undefined)
}

export async function resolveDefaultPromptFreeAntigravityCredential(
  target: LocalAccountRuntimeTarget,
  now: () => number
): Promise<ResolvedAntigravityCloudCodeCredential> {
  try {
    const service = await getAntigravityAccountService(
      target.runtime === 'wsl'
        ? { runtime: 'wsl', wslDistro: target.wslDistro }
        : { runtime: 'host' }
    )
    const resolved = await service.runPromptFreeUsageOp(
      (deps, persistVerified) =>
        resolvePromptFreeAntigravityCredentialFromDeps(
          deps,
          persistVerified,
          (accountId, previousContents, next) =>
            persistRefreshedVaultCredential(service, accountId, previousContents, next, now)
        ),
      'parallel'
    )
    return resolved ?? { kind: 'vault-account-required' }
  } catch {
    return { kind: 'vault-account-required' }
  }
}

/** Refreshes an expired vault token by running `agy models` inside an isolated file-store temp home
 *  so macOS Keychain and the user's `~/.gemini` directory are never touched. */
export async function refreshAntigravityCredentialViaIsolatedCli(options: {
  credential: AntigravityNativeCredential
  program: string
  env: NodeJS.ProcessEnv
  networkProxySettings?: NetworkProxySettings
  runCommand?: typeof runProcess
  signal?: AbortSignal
}): Promise<AntigravityNativeCredential | null> {
  if (!options.credential.refreshToken || options.signal?.aborted) {
    return null
  }
  const proxy = await resolveConfiguredOrSystemProxyEnv(options.env, {
    settings: options.networkProxySettings,
    targetUrls: ANTIGRAVITY_USAGE_PROXY_PROBE_URLS,
    signal: options.signal
  })
  if (
    options.signal?.aborted ||
    proxy.source === 'unsupported-system-proxy' ||
    proxy.source === 'conflicting-system-proxy'
  ) {
    return null
  }
  const runCommand = options.runCommand ?? runProcess
  const tempHome = await mkdtemp(join(tmpdir(), 'orca-agy-quota-refresh-'))
  const appDataDir = join(tempHome, '.gemini', 'antigravity-cli')
  const tokenFile = join(appDataDir, 'antigravity-oauth-token')
  try {
    await mkdir(appDataDir, { recursive: true, mode: 0o700 })
    await writeFile(tokenFile, options.credential.contents, { mode: 0o600 })
    const result = await runCommand({
      program: options.program,
      args: ['models'],
      env: {
        ...(proxy.env ?? options.env),
        ...ANTIGRAVITY_PROBE_ENV,
        HOME: tempHome,
        USERPROFILE: tempHome,
        // Forces agy's file-based token backend so Keychain is never accessed or prompted.
        SSH_CONNECTION: '127.0.0.1 1 127.0.0.1 22'
      },
      timeoutMs: REFRESH_TIMEOUT_MS,
      maxOutputBytes: 64 * 1024,
      signal: options.signal
    })
    if (options.signal?.aborted || result.timedOut || result.code !== 0) {
      return null
    }
    const refreshed = parseAntigravityNativeCredential(await readFile(tokenFile, 'utf8'))
    const tokenChanged = refreshed.accessToken !== options.credential.accessToken
    const expiryExtended =
      refreshed.accessTokenExpiresAt !== null &&
      (options.credential.accessTokenExpiresAt === null ||
        refreshed.accessTokenExpiresAt > options.credential.accessTokenExpiresAt)
    return tokenChanged || expiryExtended ? refreshed : null
  } catch {
    return null
  } finally {
    await rm(tempHome, { recursive: true, force: true }).catch(() => undefined)
  }
}
