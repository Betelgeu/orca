import { readdir, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import type { AgyRequestTelemetryRecord } from '../../shared/antigravity-powertools/agy-powertools-types'
import { readAgyConversationDbInWorker } from './agy-sqlite-worker-client'
import type { AgyConversationDbReadResult } from '../foreign-sqlite-readers/readers/agy-conversation-db'

const DB_FILE_RE = /^[\w-]+\.db$/
const MAX_CACHED_DATABASES = 160

export type ParsedAgyConversationDb = AgyConversationDbReadResult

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
  const fallbackMtimeMs = Number.parseFloat(stamp.split(':')[0] ?? '0') || Date.now()
  const parsed = await readAgyConversationDbInWorker({
    dbPath,
    conversationId,
    dataDir,
    fallbackMtimeMs
  })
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
