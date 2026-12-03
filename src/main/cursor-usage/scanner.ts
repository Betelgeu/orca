import { basename } from 'node:path'
import { yieldToEventLoop } from '../../shared/concurrency/event-loop-yield'
import type { UsageScanWorktreeRef } from '../usage/provider-lifecycle/usage-provider-contract'
import { getLocalUsageDay } from '../usage/reporting/range-query/usage-calendar-range'
import { createUsageEventAggregation } from '../usage/rollups/usage-event-aggregation'
import {
  createUsageWorktreeResolver,
  type UsageWorktreeResolver
} from '../usage/worktree-attribution/usage-worktree-resolver'
import { readCursorAcpSessionRecord, readCursorTranscriptRecord } from './cursor-acp-session-reader'
import {
  compareCursorSourcePriority,
  discoverCursorUsageSources,
  readCursorWorkspaceStorageMap,
  type DiscoveredCursorSource
} from './cursor-source-discovery'
import { readCursorStateDbSessions, type ParsedCursorSessionRecord } from './cursor-state-db-reader'
import type {
  CursorUsageAttributedEvent,
  CursorUsageDailyAggregate,
  CursorUsageMetric,
  CursorUsagePersistedSource,
  CursorUsageSession
} from './types'

const YIELD_EVERY_SOURCES = 4

const cursorUsageAggregation = createUsageEventAggregation<
  CursorUsageAttributedEvent,
  CursorUsageMetric
>({
  metric: {
    empty: () => ({
      turnCount: 0,
      exactTokenEvents: 0,
      contextTokenEvents: 0
    }),
    fromEvent: (event) => ({
      turnCount: event.turnCount,
      exactTokenEvents: event.exactTokenEvents,
      contextTokenEvents: event.contextTokenEvents
    }),
    fold: (target, source) => {
      target.turnCount += source.turnCount
      target.exactTokenEvents += source.exactTokenEvents
      target.contextTokenEvents += source.contextTokenEvents
    }
  },
  cloneSessionForMerge: (session) => ({
    ...session,
    locationBreakdown: session.locationBreakdown.map((entry) => ({ ...entry })),
    modelBreakdown: session.modelBreakdown.map((entry) => ({ ...entry })),
    locationModelBreakdown: session.locationModelBreakdown.map((entry) => ({ ...entry }))
  })
})

function attributeCursorSession(
  record: ParsedCursorSessionRecord,
  resolveWorktree: UsageWorktreeResolver
): CursorUsageAttributedEvent | null {
  const timestamp = new Date(record.lastTimestampMs).toISOString()
  const day = getLocalUsageDay(timestamp)
  if (!day) {
    return null
  }
  let projectKey = record.projectKey ?? 'cursor:local'
  let projectLabel = record.projectLabel ?? 'Cursor'
  let repoId: string | null = null
  let worktreeId: string | null = null

  if (record.cwd) {
    const worktree = resolveWorktree(record.cwd)
    if (worktree) {
      projectKey = `worktree:${worktree.worktreeId}`
      projectLabel = worktree.displayName
      repoId = worktree.repoId
      worktreeId = worktree.worktreeId
    } else {
      projectKey = `path:${record.cwd}`
      projectLabel = basename(record.cwd) || record.cwd
    }
  }

  return {
    sessionId: record.sessionId,
    timestamp,
    day,
    model: record.model,
    projectKey,
    projectLabel,
    repoId,
    worktreeId,
    inputTokens: record.inputTokens,
    cachedInputTokens: record.cachedInputTokens,
    outputTokens: record.outputTokens,
    reasoningOutputTokens: record.reasoningOutputTokens,
    totalTokens: record.totalTokens,
    turnCount: record.turnCount,
    exactTokenEvents: record.tokenSource === 'exact' ? 1 : 0,
    contextTokenEvents: record.tokenSource === 'context' ? 1 : 0
  }
}

async function parseCursorSource(
  source: DiscoveredCursorSource,
  resolveWorktree: UsageWorktreeResolver,
  claimSession: (sessionId: string) => boolean
): Promise<CursorUsagePersistedSource> {
  let records: ParsedCursorSessionRecord[] = []
  if (source.kind === 'state-db') {
    const workspaceMap = await readCursorWorkspaceStorageMap(source.path)
    records = readCursorStateDbSessions(source.path, workspaceMap, source.mtimeMs)
  } else if (source.kind === 'acp-session' && source.sessionId) {
    const record = await readCursorAcpSessionRecord(source.path, source.sessionId, source.mtimeMs)
    if (record) {
      records = [record]
    }
  } else if (source.kind === 'transcript' && source.sessionId) {
    const record = await readCursorTranscriptRecord(source.path, source.sessionId, source.mtimeMs)
    if (record) {
      records = [record]
    }
  }

  const events: CursorUsageAttributedEvent[] = []
  const ownedSessionIds: string[] = []
  let hasDeferredClaims = false

  for (const record of records) {
    if (!claimSession(record.sessionId)) {
      hasDeferredClaims = true
      continue
    }
    ownedSessionIds.push(record.sessionId)
    const attributed = attributeCursorSession(record, resolveWorktree)
    if (attributed) {
      events.push(attributed)
    }
  }

  const aggregated = cursorUsageAggregation.aggregate(events)
  // Preserve each session's true firstTimestampMs so durationMinutes reflects full session span.
  const firstBySessionId = new Map(
    records.map((record) => [record.sessionId, new Date(record.firstTimestampMs).toISOString()])
  )
  for (const session of aggregated.sessions) {
    const firstTs = firstBySessionId.get(session.sessionId)
    if (firstTs && firstTs < session.firstTimestamp) {
      session.firstTimestamp = firstTs
    }
  }

  return {
    path: source.path,
    kind: source.kind,
    mtimeMs: source.mtimeMs,
    size: source.size,
    walStamp: source.walStamp,
    ...aggregated,
    ownedSessionIds,
    hasDeferredClaims
  }
}

export async function scanCursorUsageSources(
  worktrees: UsageScanWorktreeRef[],
  previousProcessedSources: CursorUsagePersistedSource[],
  onFilesScanned?: (count: number) => void,
  options: { stateDbPaths?: readonly string[]; cliRoot?: string } = {}
): Promise<{
  processedSources: CursorUsagePersistedSource[]
  sessions: CursorUsageSession[]
  dailyAggregates: CursorUsageDailyAggregate[]
}> {
  const [discovered, resolveWorktree] = await Promise.all([
    discoverCursorUsageSources(options),
    createUsageWorktreeResolver(worktrees)
  ])
  const previousByPath = new Map(previousProcessedSources.map((entry) => [entry.path, entry]))
  const currentPaths = new Set(discovered.map((entry) => entry.path))
  const lostOwnerPath = previousProcessedSources.some(
    (entry) => !currentPaths.has(entry.path) && entry.ownedSessionIds.length > 0
  )

  const reusedByPath = new Map<string, CursorUsagePersistedSource>()
  const toParse: DiscoveredCursorSource[] = []

  for (const source of discovered) {
    const previous = previousByPath.get(source.path)
    const mustReclaim = lostOwnerPath && previous?.hasDeferredClaims !== false
    const canReuse =
      !mustReclaim &&
      previous !== undefined &&
      previous.kind === source.kind &&
      previous.mtimeMs === source.mtimeMs &&
      previous.size === source.size &&
      previous.walStamp === source.walStamp
    if (canReuse) {
      reusedByPath.set(source.path, previous)
    } else {
      toParse.push(source)
    }
  }

  // If state.vscdb changed, lower-priority sources (acp/transcript) that previously owned sessions must yield if state.vscdb now owns them.
  const higherPriorityReparsed = toParse.some((source) => source.kind === 'state-db')
  if (higherPriorityReparsed) {
    for (const [path, reused] of reusedByPath) {
      if (reused.kind !== 'state-db') {
        reusedByPath.delete(path)
        const match = discovered.find((item) => item.path === path)
        if (match) {
          toParse.push(match)
        }
      }
    }
  }

  const sessionOwnerById = new Map<string, string>()
  for (const reused of [...reusedByPath.values()].sort(compareCursorSourcePriority)) {
    for (const sessionId of reused.ownedSessionIds) {
      if (!sessionOwnerById.has(sessionId)) {
        sessionOwnerById.set(sessionId, reused.path)
      }
    }
  }

  const parsedByPath = new Map<string, CursorUsagePersistedSource>()
  const orderedToParse = [...toParse].sort(compareCursorSourcePriority)
  for (const [index, source] of orderedToParse.entries()) {
    const processed = await parseCursorSource(source, resolveWorktree, (sessionId) => {
      const owner = sessionOwnerById.get(sessionId)
      if (owner !== undefined && owner !== source.path) {
        return false
      }
      sessionOwnerById.set(sessionId, source.path)
      return true
    })
    parsedByPath.set(source.path, processed)
    onFilesScanned?.(1)
    if ((index + 1) % YIELD_EVERY_SOURCES === 0) {
      await yieldToEventLoop()
    }
  }

  const processedSources: CursorUsagePersistedSource[] = []
  const sessionsById = new Map<string, CursorUsageSession>()
  const dailyByKey = new Map<string, CursorUsageDailyAggregate>()
  for (const source of discovered) {
    const processed = reusedByPath.get(source.path) ?? parsedByPath.get(source.path)
    if (!processed) {
      continue
    }
    processedSources.push(processed)
    cursorUsageAggregation.mergeSessions(sessionsById, processed.sessions)
    cursorUsageAggregation.mergeDailyAggregates(dailyByKey, processed.dailyAggregates)
  }

  return {
    processedSources,
    sessions: cursorUsageAggregation.finalizeSessions(sessionsById),
    dailyAggregates: cursorUsageAggregation.sortDailyAggregates(dailyByKey)
  }
}
