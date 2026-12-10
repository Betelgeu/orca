import type { SQLInputValue } from 'node:sqlite'
import { join } from 'node:path'
import SyncDatabase, { isSqliteAvailable } from '../../sqlite/sync-database'
import {
  decodeAgyGeneration,
  decodeStepCreatedMs,
  type DecodedAgyGeneration
} from '../../antigravity-powertools/agy-protobuf-decoder'
import type { AgyRequestTelemetryRecord } from '../../../shared/antigravity-powertools/agy-powertools-types'

export type AgyConversationDbReadResult = {
  conversationId: string
  dataDir: string
  generations: DecodedAgyGeneration[]
  requests: AgyRequestTelemetryRecord[]
  compactionCount: number
  latestTimestampMs: number
}

export type AgyConversationDbQuery = {
  dbPath: string
  conversationId: string
  dataDir: string
  fallbackMtimeMs: number
}

export type AgyForkRewriteQuery = {
  targetDbPath: string
  conversationStore: string
  sourceSessionId: string
  newSessionId: string
  newTrajectoryId: string
  title?: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function toSqlInputValue(value: unknown): SQLInputValue {
  if (
    value === null ||
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'bigint' ||
    value instanceof Uint8Array
  ) {
    return value
  }
  return null
}

function resolveSpeedMetrics(params: {
  outputTokens: number
  ttftMs: number | null
  streamingMs: number | null
}): { durationMs: number | null; tps: number | null; tpsMode: 'stream' | 'whole' | null } {
  const out = Math.max(0, params.outputTokens)
  const durationMs =
    params.ttftMs !== null && params.streamingMs !== null
      ? params.ttftMs + params.streamingMs
      : params.streamingMs
  const bufferedTail =
    durationMs !== null &&
    durationMs > 0 &&
    params.streamingMs !== null &&
    params.streamingMs < 1500 &&
    params.streamingMs / durationMs < 0.06 &&
    out >= 500
  const isStreamed =
    params.streamingMs !== null && params.streamingMs >= 500 && out >= 20 && !bufferedTail
  const effectiveMs = isStreamed ? params.streamingMs : durationMs
  if (out <= 0 || effectiveMs === null || effectiveMs <= 0) {
    return { durationMs, tps: null, tpsMode: null }
  }
  const tps = Number(((out * 1000) / effectiveMs).toFixed(1))
  return { durationMs, tps, tpsMode: isStreamed ? 'stream' : 'whole' }
}

export function readAgyConversationDbSync(
  query: AgyConversationDbQuery
): AgyConversationDbReadResult | null {
  if (!isSqliteAvailable()) {
    return null
  }
  const { dbPath, conversationId, dataDir, fallbackMtimeMs } = query
  let db: SyncDatabase | null = null
  try {
    db = new SyncDatabase(dbPath, { readonly: true, fileMustExist: true, timeout: 500 })
    const generations: DecodedAgyGeneration[] = []
    try {
      const rows = db.prepare('SELECT idx, data FROM gen_metadata ORDER BY idx').all()
      for (const row of rows) {
        if (isRecord(row) && row.data instanceof Uint8Array) {
          const decoded = decodeAgyGeneration(Number(row.idx), row.data)
          if (decoded) {
            generations.push(decoded)
          }
        }
      }
    } catch {
      // Table may not exist on fresh/empty conversation databases.
    }

    const stepTimes = new Map<number, number>()
    let compactionCount = 0
    try {
      const colInfo = db.prepare('PRAGMA table_info(steps)').all()
      const hasStepType = colInfo.some((col) => isRecord(col) && col.name === 'step_type')
      const sql = hasStepType
        ? 'SELECT idx, step_type, metadata FROM steps ORDER BY idx'
        : 'SELECT idx, metadata FROM steps ORDER BY idx'
      const stepRows = db.prepare(sql).all()
      for (const row of stepRows) {
        if (!isRecord(row)) {
          continue
        }
        const metadata = row.metadata instanceof Uint8Array ? row.metadata : null
        const createdMs = decodeStepCreatedMs(metadata)
        if (createdMs !== null) {
          stepTimes.set(Number(row.idx), createdMs)
        }
        if (hasStepType && row.step_type === 23) {
          compactionCount += 1
        }
      }
    } catch {
      // Steps table optional.
    }

    const requests: AgyRequestTelemetryRecord[] = []
    let latestTimestampMs = 0

    for (const gen of generations) {
      if (
        !gen.modelName &&
        !gen.error &&
        gen.inputTokens === 0 &&
        gen.outputTokens === 0 &&
        gen.cacheReadTokens === 0
      ) {
        continue
      }
      const stepCreated = gen.stepIndices
        .map((idx) => stepTimes.get(idx))
        .filter((ts): ts is number => typeof ts === 'number' && Number.isFinite(ts))
      const timestampMs =
        stepCreated.length > 0 ? Math.min(...stepCreated) : Math.round(fallbackMtimeMs)
      if (timestampMs > latestTimestampMs) {
        latestTimestampMs = timestampMs
      }
      const speed = resolveSpeedMetrics({
        outputTokens: gen.outputTokens,
        ttftMs: gen.ttftMs,
        streamingMs: gen.streamingMs
      })
      requests.push({
        id: gen.requestId || `${gen.executionId || conversationId}:${gen.index}:${gen.modelName}`,
        conversationId,
        model: gen.modelName || 'Unknown Model',
        ...(gen.role ? { role: gen.role } : {}),
        timestampMs,
        inputTokens: gen.inputTokens,
        outputTokens: gen.outputTokens,
        cacheReadTokens: gen.cacheReadTokens,
        cacheWriteTokens: gen.cacheWriteTokens,
        thinkingTokens: gen.thinkingTokens,
        ttftMs: gen.ttftMs !== null ? Math.round(gen.ttftMs) : null,
        streamingMs: gen.streamingMs !== null ? Math.round(gen.streamingMs) : null,
        durationMs: speed.durationMs !== null ? Math.round(speed.durationMs) : null,
        tps: speed.tps,
        tpsMode: speed.tpsMode,
        retries: gen.retries,
        error: gen.error,
        status: gen.error ? 'error' : gen.outputTokens > 0 ? 'success' : 'recorded'
      })
    }

    return {
      conversationId,
      dataDir,
      generations,
      requests,
      compactionCount,
      latestTimestampMs: latestTimestampMs || Math.round(fallbackMtimeMs)
    }
  } catch {
    return null
  } finally {
    try {
      db?.close()
    } catch {
      // Ignore close failures on readonly handle.
    }
  }
}

export function rewriteAgyForkedDbSync(query: AgyForkRewriteQuery): boolean {
  if (!isSqliteAvailable()) {
    return false
  }
  const db = new SyncDatabase(query.targetDbPath)
  try {
    const hasMeta = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'trajectory_meta'")
      .get()
    if (!hasMeta) {
      return false
    }
    const change = db
      .prepare('UPDATE trajectory_meta SET cascade_id = ?, trajectory_id = ? WHERE cascade_id = ?')
      .run(query.newSessionId, query.newTrajectoryId, query.sourceSessionId)
    if (Number(change.changes) !== 1) {
      return false
    }
  } finally {
    db.close()
  }

  const summariesDbPath = join(query.conversationStore, 'conversation_summaries.db')
  let summaryDb: SyncDatabase | null = null
  try {
    summaryDb = new SyncDatabase(summariesDbPath)
    const rawRow = summaryDb
      .prepare('SELECT * FROM conversation_summaries WHERE conversation_id = ?')
      .get(query.sourceSessionId)
    if (isRecord(rawRow)) {
      const nowIso = new Date().toISOString()
      const nextTitle =
        query.title?.trim() || (typeof rawRow.title === 'string' ? rawRow.title : '')
      const columns = Object.keys(rawRow)
      const nextRow: Record<string, unknown> = {
        ...rawRow,
        conversation_id: query.newSessionId,
        title: nextTitle,
        last_modified_time: nowIso,
        parent_conversation_id: query.sourceSessionId,
        not_fully_idle: 0,
        killed: 0
      }
      const placeholders = columns.map(() => '?').join(', ')
      const values: SQLInputValue[] = columns.map((col) => toSqlInputValue(nextRow[col]))
      summaryDb
        .prepare(
          `INSERT OR REPLACE INTO conversation_summaries (${columns.join(', ')}) VALUES (${placeholders})`
        )
        .run(...values)

      const hasParents = summaryDb
        .prepare(
          "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'conversation_parents'"
        )
        .get()
      if (hasParents) {
        summaryDb
          .prepare(
            'INSERT OR REPLACE INTO conversation_parents (conversation_id, parent_id) VALUES (?, ?)'
          )
          .run(query.newSessionId, query.sourceSessionId)
      }
    }
  } catch {
    // Summary cache is advisory; agy rebuilds it from conversations/<id>.db if locked or absent.
  } finally {
    summaryDb?.close()
  }
  return true
}
