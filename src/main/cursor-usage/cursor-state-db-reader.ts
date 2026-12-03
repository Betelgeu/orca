import SyncDatabase, { isSqliteAvailable } from '../sqlite/sync-database'
import { parseCursorWorkspaceUri, type CursorWorkspaceResolution } from './cursor-source-discovery'

export type ParsedCursorSessionRecord = {
  sessionId: string
  firstTimestampMs: number
  lastTimestampMs: number
  model: string | null
  cwd: string | null
  projectKey: string | null
  projectLabel: string | null
  turnCount: number
  inputTokens: number
  cachedInputTokens: number
  outputTokens: number
  reasoningOutputTokens: number
  totalTokens: number
  tokenSource: 'exact' | 'context' | 'none'
}

type BubbleAggregateRow = {
  composerId: string
  bubbleCount: number
  userTurns: number
  exactInputTokens: number
  exactOutputTokens: number
  minCreatedAt: string | null
  maxCreatedAt: string | null
  modelName: string | null
}

type ComposerHeaderMeta = {
  workspaceId: string | null
  createdAt: number | null
  lastUpdatedAt: number | null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return isRecord(value) ? value : null
}

function asPositiveInt(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.round(value) : 0
}

function asTimestampMs(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value) && value > 1_000_000_000_000) {
    return Math.round(value)
  }
  if (typeof value === 'string' && value.trim()) {
    const parsed = Date.parse(value)
    if (Number.isFinite(parsed) && parsed > 1_000_000_000_000) {
      return parsed
    }
  }
  return null
}

function cleanModelName(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null
  }
  const trimmed = value.trim()
  if (!trimmed || trimmed === 'default') {
    return null
  }
  return trimmed
}

function tableExists(db: SyncDatabase, name: string): boolean {
  const row = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(name)
  return Boolean(row)
}

function readComposerHeaders(db: SyncDatabase): Map<string, ComposerHeaderMeta> {
  const headers = new Map<string, ComposerHeaderMeta>()
  if (!tableExists(db, 'composerHeaders')) {
    return headers
  }
  try {
    const rows = db
      .prepare('SELECT composerId, workspaceId, createdAt, lastUpdatedAt FROM composerHeaders')
      .all()
    for (const raw of rows) {
      const row = asRecord(raw)
      const composerId = typeof row?.composerId === 'string' ? row.composerId : ''
      if (!composerId) {
        continue
      }
      headers.set(composerId, {
        workspaceId: typeof row?.workspaceId === 'string' ? row.workspaceId : null,
        createdAt: asTimestampMs(row?.createdAt),
        lastUpdatedAt: asTimestampMs(row?.lastUpdatedAt)
      })
    }
  } catch {
    // Optional table schema differences are ignored.
  }
  return headers
}

function readBubbleAggregates(db: SyncDatabase): Map<string, BubbleAggregateRow> {
  const byComposer = new Map<string, BubbleAggregateRow>()
  try {
    const rows = db
      .prepare(
        `SELECT
          substr(key, 10, instr(substr(key, 10), ':') - 1) AS cid,
          count(*) AS bubbleCount,
          sum(CASE WHEN json_valid(value) AND json_extract(value, '$.type') = 1 THEN 1 ELSE 0 END) AS userTurns,
          sum(CASE WHEN json_valid(value) THEN coalesce(json_extract(value, '$.tokenCount.inputTokens'), 0) ELSE 0 END) AS exactIn,
          sum(CASE WHEN json_valid(value) THEN coalesce(json_extract(value, '$.tokenCount.outputTokens'), 0) ELSE 0 END) AS exactOut,
          min(CASE WHEN json_valid(value) THEN json_extract(value, '$.createdAt') END) AS minCreatedAt,
          max(CASE WHEN json_valid(value) THEN json_extract(value, '$.createdAt') END) AS maxCreatedAt,
          max(CASE WHEN json_valid(value) THEN json_extract(value, '$.modelInfo.modelName') END) AS modelName
        FROM cursorDiskKV
        WHERE key >= 'bubbleId:' AND key < 'bubbleId;'
        GROUP BY cid`
      )
      .all()
    for (const raw of rows) {
      const row = asRecord(raw)
      const cid = typeof row?.cid === 'string' ? row.cid : ''
      if (!cid) {
        continue
      }
      byComposer.set(cid, {
        composerId: cid,
        bubbleCount: asPositiveInt(row?.bubbleCount),
        userTurns: asPositiveInt(row?.userTurns),
        exactInputTokens: asPositiveInt(row?.exactIn),
        exactOutputTokens: asPositiveInt(row?.exactOut),
        minCreatedAt: typeof row?.minCreatedAt === 'string' ? row.minCreatedAt : null,
        maxCreatedAt: typeof row?.maxCreatedAt === 'string' ? row.maxCreatedAt : null,
        modelName: cleanModelName(row?.modelName)
      })
    }
  } catch {
    // Fall back to composerData alone if JSON1 or bubbleId rows are unavailable.
  }
  return byComposer
}

function resolveComposerWorkspace(
  composer: Record<string, unknown>,
  headerWorkspaceId: string | null,
  workspaceMap: ReadonlyMap<string, CursorWorkspaceResolution>
): CursorWorkspaceResolution | null {
  const workspaceIdentifier = asRecord(composer.workspaceIdentifier)
  const workspaceId =
    (typeof workspaceIdentifier?.id === 'string' ? workspaceIdentifier.id : null) ??
    headerWorkspaceId
  if (workspaceId && workspaceId !== 'empty-window') {
    const mapped = workspaceMap.get(workspaceId)
    if (mapped) {
      return mapped
    }
  }
  const trackedGitRepos = Array.isArray(composer.trackedGitRepos) ? composer.trackedGitRepos : []
  for (const entry of trackedGitRepos) {
    const repoPath =
      typeof entry === 'string'
        ? entry
        : typeof asRecord(entry)?.path === 'string'
          ? String(asRecord(entry)?.path)
          : null
    if (repoPath) {
      const parsed = parseCursorWorkspaceUri(repoPath)
      if (parsed) {
        return parsed
      }
    }
  }
  return null
}

/** Read-only extraction of Cursor Desktop composer sessions and token snapshots from `state.vscdb`. */
export function readCursorStateDbSessions(
  dbPath: string,
  workspaceMap: ReadonlyMap<string, CursorWorkspaceResolution>,
  fallbackMtimeMs: number
): ParsedCursorSessionRecord[] {
  if (!isSqliteAvailable()) {
    return []
  }
  let db: SyncDatabase | null = null
  try {
    db = new SyncDatabase(dbPath, { readonly: true, fileMustExist: true, timeout: 1000 })
    db.pragma('query_only = ON')
    if (!tableExists(db, 'cursorDiskKV')) {
      return []
    }
    const headersById = readComposerHeaders(db)
    const bubblesById = readBubbleAggregates(db)
    const composerRows = db
      .prepare(
        "SELECT substr(key, 14) AS composerId, CAST(value AS TEXT) AS rawValue FROM cursorDiskKV WHERE key >= 'composerData:' AND key < 'composerData;'"
      )
      .all()

    const records: ParsedCursorSessionRecord[] = []
    for (const rawRow of composerRows) {
      const row = asRecord(rawRow)
      const composerId = typeof row?.composerId === 'string' ? row.composerId : ''
      const rawValue = typeof row?.rawValue === 'string' ? row.rawValue : ''
      if (!composerId || !rawValue || composerId === 'empty-state-draft') {
        continue
      }
      let composer: Record<string, unknown> | null = null
      try {
        composer = asRecord(JSON.parse(rawValue))
      } catch {
        continue
      }
      if (!composer || composer.isDraft === true) {
        continue
      }

      const header = headersById.get(composerId)
      const bubbles = bubblesById.get(composerId)
      const conversationHeadersLen = Array.isArray(composer.fullConversationHeadersOnly)
        ? composer.fullConversationHeadersOnly.length
        : 0

      const exactIn = bubbles?.exactInputTokens ?? 0
      const exactOut = bubbles?.exactOutputTokens ?? 0
      const promptBreakdown = asRecord(composer.promptTokenBreakdown)
      const contextTokens = Math.max(
        asPositiveInt(composer.contextTokensUsed),
        asPositiveInt(promptBreakdown?.totalUsedTokens)
      )

      const hasActivity =
        exactIn > 0 ||
        exactOut > 0 ||
        contextTokens > 0 ||
        conversationHeadersLen > 0 ||
        (bubbles?.bubbleCount ?? 0) > 0
      if (!hasActivity) {
        continue
      }

      const tokenSource: ParsedCursorSessionRecord['tokenSource'] =
        exactIn > 0 || exactOut > 0 ? 'exact' : contextTokens > 0 ? 'context' : 'none'
      const inputTokens =
        tokenSource === 'exact' ? exactIn : tokenSource === 'context' ? contextTokens : 0
      const outputTokens = tokenSource === 'exact' ? exactOut : 0
      const totalTokens = inputTokens + outputTokens

      const turnCount =
        bubbles && bubbles.userTurns > 0
          ? bubbles.userTurns
          : conversationHeadersLen > 0
            ? conversationHeadersLen
            : bubbles && bubbles.bubbleCount > 0
              ? 1
              : 1

      const createdAt =
        asTimestampMs(composer.createdAt) ??
        header?.createdAt ??
        asTimestampMs(bubbles?.minCreatedAt) ??
        fallbackMtimeMs
      const lastUpdatedAt =
        asTimestampMs(composer.lastUpdatedAt) ??
        header?.lastUpdatedAt ??
        asTimestampMs(bubbles?.maxCreatedAt) ??
        createdAt

      const modelConfig = asRecord(composer.modelConfig)
      const model = cleanModelName(modelConfig?.modelName) ?? bubbles?.modelName ?? null
      const workspace = resolveComposerWorkspace(
        composer,
        header?.workspaceId ?? null,
        workspaceMap
      )

      records.push({
        sessionId: composerId,
        firstTimestampMs: Math.min(createdAt, lastUpdatedAt),
        lastTimestampMs: Math.max(createdAt, lastUpdatedAt),
        model,
        cwd: workspace?.cwd ?? null,
        projectKey: workspace?.projectKey ?? null,
        projectLabel: workspace?.projectLabel ?? null,
        turnCount,
        inputTokens,
        cachedInputTokens: 0,
        outputTokens,
        reasoningOutputTokens: 0,
        totalTokens,
        tokenSource
      })
    }
    return records
  } catch {
    return []
  } finally {
    try {
      db?.close()
    } catch {
      // Ignore readonly close failures.
    }
  }
}
