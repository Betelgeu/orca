import { access } from 'node:fs/promises'
import { spawnWorkerThread } from '../../worker-threads/worker-thread-spawn'
import {
  currentWorkerEntryLayout,
  resolveWorkerThreadEntryPath
} from '../../worker-threads/worker-thread-entry-path'
import type { ClaudeUsageDailyAggregate, ClaudeUsageSession } from '../../claude-usage/types'
import type { CodexUsageDailyAggregate, CodexUsageSession } from '../../codex-usage/types'
import type { OpenCodeUsageDailyAggregate, OpenCodeUsageSession } from '../../opencode-usage/types'
import type { MuseUsageDailyAggregate, MuseUsageSession } from '../../muse-usage/types'
import type {
  AntigravityUsageDailyAggregate,
  AntigravityUsageSession
} from '../../antigravity-usage/types'
import type { CursorUsageDailyAggregate, CursorUsageSession } from '../../cursor-usage/types'
import type { UsageScanWorktreeRef } from '../provider-lifecycle/usage-provider-contract'
import type {
  UsageCacheSplitRequest,
  UsageCacheSplitResult,
  UsageSourceCacheRef
} from '../cache/usage-source-cache-file'
import type { UsageScanWorkerScanBody, UsageScanWorkerValue } from './usage-scan-worker-protocol'
import {
  scanAntigravityUsageOnWorker,
  scanClaudeUsageOnWorker,
  scanCodexUsageOnWorker,
  scanCursorUsageOnWorker,
  scanMuseUsageOnWorker,
  scanOpenCodeUsageOnWorker,
  UsageScanWorkerClient
} from './usage-scan-worker-client'

// Keep built-entry layout and the shared singleton outside provider stores and the transport client.

export const USAGE_SCAN_WORKER_ENTRY_FILENAME = 'usage-scan-worker-entry.js'

let sharedClient: UsageScanWorkerClient | null = null

async function getSharedClient(): Promise<UsageScanWorkerClient> {
  if (sharedClient) {
    return sharedClient
  }
  const workerPath = resolveWorkerThreadEntryPath(
    currentWorkerEntryLayout(__dirname),
    USAGE_SCAN_WORKER_ENTRY_FILENAME
  )
  // Reject missing entries before spawning; never await a worker that cannot become ready.
  try {
    await access(workerPath)
  } catch {
    throw new Error(`Usage scan worker entry not found: ${workerPath}`)
  }
  sharedClient ??= new UsageScanWorkerClient({
    workerFactory: () => spawnWorkerThread(workerPath, { name: 'orca-usage-scan' })
  })
  return sharedClient
}

async function dispatchWorkerScan(body: UsageScanWorkerScanBody): Promise<UsageScanWorkerValue> {
  const client = await getSharedClient()
  return client.scan(body)
}

export function scanClaudeUsageFilesViaWorker(
  worktrees: UsageScanWorktreeRef[],
  sourceCache: UsageSourceCacheRef,
  profileDirs: string[]
): Promise<{
  sessions: ClaudeUsageSession[]
  dailyAggregates: ClaudeUsageDailyAggregate[]
}> {
  return scanClaudeUsageOnWorker(
    (body) => dispatchWorkerScan(body.providerId === 'claude' ? { ...body, profileDirs } : body),
    worktrees,
    sourceCache
  )
}

export function scanCodexUsageFilesViaWorker(
  worktrees: UsageScanWorktreeRef[],
  sourceCache: UsageSourceCacheRef
): Promise<{
  sessions: CodexUsageSession[]
  dailyAggregates: CodexUsageDailyAggregate[]
}> {
  return scanCodexUsageOnWorker(dispatchWorkerScan, worktrees, sourceCache)
}

export function scanOpenCodeUsageDatabasesViaWorker(
  worktrees: UsageScanWorktreeRef[],
  sourceCache: UsageSourceCacheRef,
  accountDataDirs: string[]
): Promise<{
  sessions: OpenCodeUsageSession[]
  dailyAggregates: OpenCodeUsageDailyAggregate[]
}> {
  return scanOpenCodeUsageOnWorker(
    (body) =>
      dispatchWorkerScan(body.providerId === 'opencode' ? { ...body, accountDataDirs } : body),
    worktrees,
    sourceCache
  )
}

export function scanMuseUsageFilesViaWorker(
  worktrees: UsageScanWorktreeRef[],
  sourceCache: UsageSourceCacheRef
): Promise<{
  sessions: MuseUsageSession[]
  dailyAggregates: MuseUsageDailyAggregate[]
}> {
  return scanMuseUsageOnWorker(dispatchWorkerScan, worktrees, sourceCache)
}

export function scanAntigravityUsageDatabasesViaWorker(
  worktrees: UsageScanWorktreeRef[],
  sourceCache: UsageSourceCacheRef
): Promise<{
  sessions: AntigravityUsageSession[]
  dailyAggregates: AntigravityUsageDailyAggregate[]
}> {
  return scanAntigravityUsageOnWorker(dispatchWorkerScan, worktrees, sourceCache)
}

export function scanCursorUsageSourcesViaWorker(
  worktrees: UsageScanWorktreeRef[],
  sourceCache: UsageSourceCacheRef
): Promise<{
  sessions: CursorUsageSession[]
  dailyAggregates: CursorUsageDailyAggregate[]
}> {
  return scanCursorUsageOnWorker(dispatchWorkerScan, worktrees, sourceCache)
}

/** Split source records on the worker; return only report JSON and whether migration occurred. */
export async function splitUsageCacheFileViaWorker(
  request: UsageCacheSplitRequest
): Promise<UsageCacheSplitResult> {
  const client = await getSharedClient()
  return client.splitCacheFile(request)
}

export async function stopUsageScanWorker(): Promise<void> {
  const client = sharedClient
  sharedClient = null
  await client?.dispose()
}
