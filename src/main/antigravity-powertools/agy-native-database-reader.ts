import { readdir, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import SyncDatabase, { isSqliteAvailable } from '../sqlite/sync-database'
import type { AgyRequestTelemetryRecord } from '../../shared/antigravity-powertools/agy-powertools-types'
import {
  decodeAgyGeneration,
  decodeStepCreatedMs,
  type DecodedAgyGeneration
} from './agy-protobuf-decoder'

const DB_FILE_RE = /^[\w-]+\.db$/
const MAX_CACHED_DATABASES = 160

export type ParsedAgyConversationDb = {
  conversationId: string
  dataDir: string
  generations: DecodedAgyGeneration[]
  requests: AgyRequestTelemetryRecord[]
  compactionCount: number
  latestTimestampMs: number
}

type CacheEntry = {
  stamp: string
  value: ParsedAgyConversationDb
}

const dbParseCache = new Map<string, CacheEntry>()

export function resolveAgyNativeDataDirs(
  env: NodeJS.ProcessEnv = process.env,
  fallbackHome: string = homedir()
): string[] {
  const home = env.HOME ?? env.USERPROFILE ?? fallbackHome
  const geminiRoot = env.GEMINI_HOME?.trim() || join(home, '.gemini')
  const candidates: string[] = [
    join(geminiRoot, 'antigravity'),
    env.ANTIGRAVITY_CLI_DATA_DIR?.trim() || join(geminiRoot, 'antigravity-cli')
  ]
  const seen = new Set<string>()
  const dirs: string[] = []
  for (const candidate of candidates) {
    const abs = resolve(candidate)
    const key = process.platform === 'win32' ? abs.toLowerCase() : abs
    if (!seen.has(key)) {
      seen.add(key)
      dirs.push(abs)
    }
  }
  return dirs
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

async function computeFileStamp(dbPath: string): Promise<string | null> {
  try {
    const mainStat = await stat(dbPath)
    if (!mainStat.isFile()) {
      return null
    }
    let walStamp = ''
    try {
      const walStat = await stat(`${dbPath}-wal`)
      walStamp = `${walStat.mtimeMs}:${walStat.size}`
    } catch {
      // No active WAL file.
    }
    return `${mainStat.mtimeMs}:${mainStat.size}|${walStamp}`
  } catch {
    return null
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function readConversationDbSync(
  dbPath: string,
  conversationId: string,
  dataDir: string,
  fallbackMtimeMs: number
): ParsedAgyConversationDb | null {
  if (!isSqliteAvailable()) {
    return null
  }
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
        id:
          gen.requestId ||
          `${conversationId}:${gen.executionId}:${gen.index}:${timestampMs}:${gen.modelName}`,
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

export async function readAgyConversationDatabase(
  dataDir: string,
  conversationId: string,
  forceRefresh = false
): Promise<ParsedAgyConversationDb | null> {
  const dbPath = join(dataDir, 'conversations', `${conversationId}.db`)
  const stamp = await computeFileStamp(dbPath)
  if (!stamp) {
    return null
  }
  const cached = dbParseCache.get(dbPath)
  if (!forceRefresh && cached?.stamp === stamp) {
    dbParseCache.delete(dbPath)
    dbParseCache.set(dbPath, cached)
    return cached.value
  }
  const mtimeMs = Number.parseFloat(stamp.split(':')[0] ?? '0') || Date.now()
  const parsed = readConversationDbSync(dbPath, conversationId, dataDir, mtimeMs)
  if (!parsed) {
    return null
  }
  dbParseCache.set(dbPath, { stamp, value: parsed })
  while (dbParseCache.size > MAX_CACHED_DATABASES) {
    const oldestKey = dbParseCache.keys().next().value
    if (oldestKey === undefined) {
      break
    }
    dbParseCache.delete(oldestKey)
  }
  return parsed
}

export async function scanAllAgyConversationDatabases(
  options: {
    dataDirs?: readonly string[]
    forceRefresh?: boolean
  } = {}
): Promise<{
  dataSources: string[]
  conversations: ParsedAgyConversationDb[]
  requests: AgyRequestTelemetryRecord[]
}> {
  const dirs = options.dataDirs ? [...options.dataDirs] : resolveAgyNativeDataDirs()
  const dataSources: string[] = []
  const conversations: ParsedAgyConversationDb[] = []
  const uniqueRequests = new Map<string, AgyRequestTelemetryRecord>()

  for (const dataDir of dirs) {
    const convDir = join(dataDir, 'conversations')
    let entries: string[]
    try {
      entries = await readdir(convDir)
    } catch {
      continue
    }
    const dbFiles = entries.filter((name) => DB_FILE_RE.test(name))
    if (dbFiles.length > 0) {
      dataSources.push(dataDir)
    }
    for (const fileName of dbFiles) {
      const conversationId = fileName.slice(0, -3)
      const parsed = await readAgyConversationDatabase(
        dataDir,
        conversationId,
        options.forceRefresh === true
      )
      if (!parsed) {
        continue
      }
      conversations.push(parsed)
      for (const req of parsed.requests) {
        if (!uniqueRequests.has(req.id)) {
          uniqueRequests.set(req.id, req)
        }
      }
    }
  }

  const requests = [...uniqueRequests.values()].sort((a, b) => b.timestampMs - a.timestampMs)
  return { dataSources, conversations, requests }
}
