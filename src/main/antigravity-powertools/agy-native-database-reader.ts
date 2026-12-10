import { lstat, readdir, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import {
  antigravityUsageStoreDirs,
  antigravityCanonicalUsageDirs
} from '../antigravity/antigravity-usage-store-dirs'
import { isSafeAntigravityConversationId } from '../antigravity/antigravity-brain-paths'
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

export async function resolveAgyNativeDataDirs(
  dataDirectory?: string,
  env: NodeJS.ProcessEnv = process.env,
  fallbackHome: string = homedir()
): Promise<string[]> {
  return dataDirectory
    ? antigravityUsageStoreDirs(dataDirectory, env, fallbackHome)
    : antigravityCanonicalUsageDirs(env, fallbackHome)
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
  if (!isSafeAntigravityConversationId(conversationId)) {
    return null
  }
  const dbPath = join(dataDir, 'conversations', `${conversationId}.db`)
  if (
    await lstat(`${dbPath}.migrating`).then(
      () => true,
      () => false
    )
  ) {
    return null
  }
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
    dataDirectory?: string
    forceRefresh?: boolean
  } = {}
): Promise<{
  dataSources: string[]
  conversations: ParsedAgyConversationDb[]
  requests: AgyRequestTelemetryRecord[]
}> {
  const dirs = options.dataDirs
    ? [...options.dataDirs]
    : await resolveAgyNativeDataDirs(options.dataDirectory)
  const dataSources: string[] = []
  const conversations: ParsedAgyConversationDb[] = []
  const uniqueRequests = new Map<string, AgyRequestTelemetryRecord>()
  const seenConversations = new Set<string>()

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
      if (!seenConversations.has(conversationId)) {
        seenConversations.add(conversationId)
        conversations.push(parsed)
      }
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
