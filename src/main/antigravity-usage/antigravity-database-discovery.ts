import { readdir, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import SyncDatabase, { isSqliteAvailable } from '../sqlite/sync-database'

const DB_FILE_RE = /^[\w-]+\.db$/

export type DiscoveredAntigravityDatabase = {
  path: string
  dataDir: string
  conversationId: string
  mtimeMs: number
  size: number
  walStamp: string
}

/** Pure-Node directory discovery matching `agy-native-database-reader.ts` without Electron imports. */
export function resolveAntigravityUsageDataDirs(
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

function parseWorkspaceUriToPath(rawUri: string): string | null {
  const trimmed = rawUri.trim()
  if (!trimmed) {
    return null
  }
  if (!trimmed.startsWith('file:')) {
    return /^(?:[/\\]|[A-Za-z]:[/\\])/.test(trimmed) ? trimmed : null
  }
  try {
    const url = new URL(trimmed)
    const windows = url.host !== '' || /^\/[A-Za-z](?::|%3[Aa])(?:\/|$)/.test(url.pathname)
    return fileURLToPath(url, { windows })
  } catch {
    return null
  }
}

export function extractPrimaryWorkspacePath(rawWorkspaceUris: string): string | null {
  const trimmed = rawWorkspaceUris.trim()
  if (!trimmed) {
    return null
  }
  let uris: string[] = []
  if (trimmed.startsWith('[')) {
    try {
      const parsed: unknown = JSON.parse(trimmed)
      if (Array.isArray(parsed)) {
        uris = parsed.filter((item): item is string => typeof item === 'string')
      }
    } catch {
      return null
    }
  } else {
    uris = [trimmed]
  }
  const resolved = uris
    .map(parseWorkspaceUriToPath)
    .filter((value): value is string => value !== null)
  if (resolved.length === 0) {
    return null
  }
  // Prefer user project folders over ephemeral ACP listing directories.
  const nonEphemeral = resolved.find((candidate) => !candidate.includes('acp-listing-sessions'))
  return nonEphemeral ?? resolved[0]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function readAntigravityWorkspaceIndex(dataDirs: readonly string[]): Map<string, string> {
  const cwdByConversationId = new Map<string, string>()
  if (!isSqliteAvailable()) {
    return cwdByConversationId
  }
  for (const dataDir of dataDirs) {
    const summariesPath = join(dataDir, 'conversation_summaries.db')
    let db: SyncDatabase | null = null
    try {
      db = new SyncDatabase(summariesPath, { readonly: true, fileMustExist: true, timeout: 500 })
      db.pragma('query_only = ON')
      const rows = db
        .prepare('SELECT conversation_id, workspace_uris FROM conversation_summaries')
        .all()
      for (const row of rows) {
        if (!isRecord(row)) {
          continue
        }
        const conversationId = typeof row.conversation_id === 'string' ? row.conversation_id : ''
        const rawUris = typeof row.workspace_uris === 'string' ? row.workspace_uris : ''
        if (!conversationId || cwdByConversationId.has(conversationId)) {
          continue
        }
        const cwd = extractPrimaryWorkspacePath(rawUris)
        if (cwd) {
          cwdByConversationId.set(conversationId, cwd)
        }
      }
    } catch {
      // Missing or locked summary cache is optional; attribution falls back cleanly.
    } finally {
      try {
        db?.close()
      } catch {
        // Ignore readonly close errors.
      }
    }
  }
  return cwdByConversationId
}

export async function getAntigravityDatabaseStamp(
  dbPath: string
): Promise<{ mtimeMs: number; size: number; walStamp: string } | null> {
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
    return {
      mtimeMs: mainStat.mtimeMs,
      size: mainStat.size,
      walStamp
    }
  } catch {
    return null
  }
}

export async function discoverAntigravityConversationDatabases(
  dataDirs: readonly string[]
): Promise<DiscoveredAntigravityDatabase[]> {
  const discovered: DiscoveredAntigravityDatabase[] = []
  for (const dataDir of dataDirs) {
    const convDir = join(dataDir, 'conversations')
    let entries: string[]
    try {
      entries = await readdir(convDir)
    } catch {
      continue
    }
    for (const fileName of entries.sort()) {
      if (!DB_FILE_RE.test(fileName)) {
        continue
      }
      if (entries.includes(`${fileName}.migrating`)) {
        continue
      }
      const dbPath = join(convDir, fileName)
      const stamp = await getAntigravityDatabaseStamp(dbPath)
      if (!stamp) {
        continue
      }
      discovered.push({
        path: dbPath,
        dataDir,
        conversationId: fileName.slice(0, -3),
        ...stamp
      })
    }
  }
  return discovered
}
