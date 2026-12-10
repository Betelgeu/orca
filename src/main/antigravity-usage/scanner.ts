import { basename } from 'node:path'
import { antigravityUsageStoreDirs } from '../antigravity/antigravity-usage-store-dirs'
import { yieldToEventLoop } from '../../shared/concurrency/event-loop-yield'
import {
  estimateAgyCacheSavingsUsd,
  estimateAgyRequestCostUsd
} from '../../shared/antigravity-powertools/agy-pricing-table'
import { readAgyConversationDbSync } from '../foreign-sqlite-readers/readers/agy-conversation-db'
import type { UsageScanWorktreeRef } from '../usage/provider-lifecycle/usage-provider-contract'
import { getLocalUsageDay } from '../usage/reporting/range-query/usage-calendar-range'
import { createUsageEventAggregation } from '../usage/rollups/usage-event-aggregation'
import {
  createUsageWorktreeResolver,
  type UsageWorktreeResolver
} from '../usage/worktree-attribution/usage-worktree-resolver'
import {
  discoverAntigravityConversationDatabases,
  readAntigravityWorkspaceIndex,
  resolveAntigravityUsageDataDirs,
  type DiscoveredAntigravityDatabase
} from './antigravity-database-discovery'
import type {
  AntigravityUsageAttributedEvent,
  AntigravityUsageDailyAggregate,
  AntigravityUsageMetric,
  AntigravityUsagePersistedDatabase,
  AntigravityUsageSession
} from './types'

const YIELD_EVERY_DATABASES = 4

function addCost(left: number | null, right: number | null): number | null {
  if (left === null && right === null) {
    return null
  }
  return (left ?? 0) + (right ?? 0)
}

const antigravityUsageAggregation = createUsageEventAggregation<
  AntigravityUsageAttributedEvent,
  AntigravityUsageMetric
>({
  metric: {
    empty: () => ({
      cacheWriteInputTokens: 0,
      estimatedCostUsd: null,
      estimatedCacheSavingsUsd: 0,
      hasUnpricedModels: false
    }),
    fromEvent: (event) => ({
      cacheWriteInputTokens: event.cacheWriteInputTokens,
      estimatedCostUsd: event.estimatedCostUsd,
      estimatedCacheSavingsUsd: event.estimatedCacheSavingsUsd,
      hasUnpricedModels: event.hasUnpricedModels
    }),
    fold: (target, source) => {
      target.cacheWriteInputTokens += source.cacheWriteInputTokens
      target.estimatedCostUsd = addCost(target.estimatedCostUsd, source.estimatedCostUsd)
      target.estimatedCacheSavingsUsd += source.estimatedCacheSavingsUsd
      target.hasUnpricedModels = target.hasUnpricedModels || source.hasUnpricedModels
    }
  },
  cloneSessionForMerge: (session) => ({
    ...session,
    locationBreakdown: session.locationBreakdown.map((entry) => ({ ...entry })),
    modelBreakdown: session.modelBreakdown.map((entry) => ({ ...entry })),
    locationModelBreakdown: session.locationModelBreakdown.map((entry) => ({ ...entry }))
  })
})

function resolveProjectAttribution(
  cwd: string | null,
  resolveWorktree: UsageWorktreeResolver
): {
  projectKey: string
  projectLabel: string
  repoId: string | null
  worktreeId: string | null
} {
  if (cwd) {
    const worktree = resolveWorktree(cwd)
    if (worktree) {
      return {
        projectKey: `worktree:${worktree.worktreeId}`,
        projectLabel: worktree.displayName,
        repoId: worktree.repoId,
        worktreeId: worktree.worktreeId
      }
    }
    const label = basename(cwd) || cwd
    return {
      projectKey: `path:${cwd}`,
      projectLabel: label,
      repoId: null,
      worktreeId: null
    }
  }
  return {
    projectKey: 'antigravity:local',
    projectLabel: 'Antigravity',
    repoId: null,
    worktreeId: null
  }
}

export function parseAntigravityConversationDatabase(
  discovered: DiscoveredAntigravityDatabase,
  cwd: string | null,
  resolveWorktree: UsageWorktreeResolver,
  options: { claimRequest?: (requestId: string) => boolean } = {}
): AntigravityUsagePersistedDatabase {
  const parsed = readAgyConversationDbSync({
    dbPath: discovered.path,
    conversationId: discovered.conversationId,
    dataDir: discovered.dataDir,
    fallbackMtimeMs: discovered.mtimeMs
  })
  const attribution = resolveProjectAttribution(cwd, resolveWorktree)
  const events: AntigravityUsageAttributedEvent[] = []
  const ownedRequestIds: string[] = []
  let hasDeferredClaims = false

  if (parsed) {
    for (const req of parsed.requests) {
      const owned = options.claimRequest ? options.claimRequest(req.id) : true
      if (!owned) {
        hasDeferredClaims = true
        continue
      }
      ownedRequestIds.push(req.id)

      const uncachedInput = Math.max(0, req.inputTokens)
      const cacheRead = Math.max(0, req.cacheReadTokens)
      const cacheWrite = Math.max(0, req.cacheWriteTokens)
      const output = Math.max(0, req.outputTokens)
      const thinking = Math.max(0, req.thinkingTokens)
      const cachedInput = cacheRead + cacheWrite
      const inputTokens = uncachedInput + cachedInput
      const totalTokens = inputTokens + output
      if (totalTokens === 0 && !req.model) {
        continue
      }

      const timestamp = new Date(req.timestampMs).toISOString()
      const day = getLocalUsageDay(timestamp)
      if (!day) {
        continue
      }

      const costInput = {
        model: req.model,
        role: req.role,
        timestampMs: req.timestampMs,
        inputTokens: uncachedInput,
        outputTokens: output,
        cacheReadTokens: cacheRead,
        cacheWriteTokens: cacheWrite
      }
      const estimatedCostUsd = estimateAgyRequestCostUsd(costInput)
      const estimatedCacheSavingsUsd = estimateAgyCacheSavingsUsd(costInput)

      events.push({
        sessionId: discovered.conversationId,
        timestamp,
        day,
        model: req.model && req.model !== 'Unknown Model' ? req.model : null,
        ...attribution,
        inputTokens,
        cachedInputTokens: cachedInput,
        cacheWriteInputTokens: cacheWrite,
        outputTokens: output,
        reasoningOutputTokens: thinking,
        totalTokens,
        estimatedCostUsd,
        estimatedCacheSavingsUsd,
        hasUnpricedModels: estimatedCostUsd === null && totalTokens > 0
      })
    }
  }

  return {
    path: discovered.path,
    mtimeMs: discovered.mtimeMs,
    size: discovered.size,
    walStamp: discovered.walStamp,
    resolvedCwd: cwd,
    ...antigravityUsageAggregation.aggregate(events),
    ownedRequestIds,
    hasDeferredClaims
  }
}

export async function scanAntigravityUsageDatabases(
  worktrees: UsageScanWorktreeRef[],
  previousProcessedDatabases: AntigravityUsagePersistedDatabase[],
  onFilesScanned?: (count: number) => void,
  options: { dataDirs?: readonly string[]; dataDirectory?: string } = {}
): Promise<{
  processedDatabases: AntigravityUsagePersistedDatabase[]
  sessions: AntigravityUsageSession[]
  dailyAggregates: AntigravityUsageDailyAggregate[]
}> {
  const dataDirs = options.dataDirs
    ? [...options.dataDirs]
    : options.dataDirectory
      ? await antigravityUsageStoreDirs(options.dataDirectory)
      : resolveAntigravityUsageDataDirs()
  const [discovered, resolveWorktree] = await Promise.all([
    discoverAntigravityConversationDatabases(dataDirs),
    createUsageWorktreeResolver(worktrees)
  ])
  const cwdByConversationId = readAntigravityWorkspaceIndex(dataDirs)
  const previousByPath = new Map(previousProcessedDatabases.map((entry) => [entry.path, entry]))
  const currentPaths = new Set(discovered.map((entry) => entry.path))
  const lostOwnerPath = previousProcessedDatabases.some(
    (entry) => !currentPaths.has(entry.path) && entry.ownedRequestIds.length > 0
  )

  const reusedByPath = new Map<string, AntigravityUsagePersistedDatabase>()
  const toParse: DiscoveredAntigravityDatabase[] = []

  for (const item of discovered) {
    const previous = previousByPath.get(item.path)
    const cwd = cwdByConversationId.get(item.conversationId) ?? null
    const mustReclaim = lostOwnerPath && previous?.hasDeferredClaims !== false
    const canReuse =
      !mustReclaim &&
      previous !== undefined &&
      previous.mtimeMs === item.mtimeMs &&
      previous.size === item.size &&
      previous.walStamp === item.walStamp &&
      previous.resolvedCwd === cwd
    if (canReuse) {
      reusedByPath.set(item.path, previous)
    } else {
      toParse.push(item)
    }
  }

  const requestOwnerById = new Map<string, string>()
  for (const [path, reused] of reusedByPath) {
    for (const reqId of reused.ownedRequestIds) {
      if (!requestOwnerById.has(reqId)) {
        requestOwnerById.set(reqId, path)
      }
    }
  }

  const parsedByPath = new Map<string, AntigravityUsagePersistedDatabase>()
  for (const [index, item] of toParse.entries()) {
    const cwd = cwdByConversationId.get(item.conversationId) ?? null
    const processed = parseAntigravityConversationDatabase(item, cwd, resolveWorktree, {
      claimRequest: (reqId) => {
        const owner = requestOwnerById.get(reqId)
        if (owner !== undefined && owner !== item.path) {
          return false
        }
        requestOwnerById.set(reqId, item.path)
        return true
      }
    })
    parsedByPath.set(item.path, processed)
    onFilesScanned?.(1)
    if ((index + 1) % YIELD_EVERY_DATABASES === 0) {
      await yieldToEventLoop()
    }
  }

  const processedDatabases: AntigravityUsagePersistedDatabase[] = []
  const sessionsById = new Map<string, AntigravityUsageSession>()
  const dailyByKey = new Map<string, AntigravityUsageDailyAggregate>()
  for (const item of discovered) {
    const processed = reusedByPath.get(item.path) ?? parsedByPath.get(item.path)
    if (!processed) {
      continue
    }
    processedDatabases.push(processed)
    antigravityUsageAggregation.mergeSessions(sessionsById, processed.sessions)
    antigravityUsageAggregation.mergeDailyAggregates(dailyByKey, processed.dailyAggregates)
  }

  return {
    processedDatabases,
    sessions: antigravityUsageAggregation.finalizeSessions(sessionsById),
    dailyAggregates: antigravityUsageAggregation.sortDailyAggregates(dailyByKey)
  }
}
