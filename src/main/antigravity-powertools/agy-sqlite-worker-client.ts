import { spawnWorkerThread } from '../worker-threads/worker-thread-spawn'
import {
  currentWorkerEntryLayout,
  resolveWorkerThreadEntryPath
} from '../worker-threads/worker-thread-entry-path'
import {
  DEFAULT_IDLE_TEARDOWN_MS,
  ForeignSqliteReaderLane,
  READ_TIMEOUT_MS
} from '../foreign-sqlite-readers/foreign-sqlite-reader-lane'
import {
  agyConversationDbReadFailure,
  agyForkRewriteFailure,
  parseAgyConversationDbResult,
  parseAgyForkRewriteResult
} from '../foreign-sqlite-readers/agy-conversation-db-result'
import {
  FOREIGN_SQLITE_READER_ENTRY_FILENAME,
  locateForeignSqliteReaderEntry
} from '../foreign-sqlite-readers/foreign-sqlite-reader-entry-path'
import type {
  AgyConversationDbQuery,
  AgyConversationDbReadResult,
  AgyForkRewriteQuery
} from '../foreign-sqlite-readers/readers/agy-conversation-db'

let resolvedEntryPath: string | null = null
let sharedLanes: ReturnType<typeof createAgySqliteLanes> | undefined

function createAgySqliteLanes(entryPath: string) {
  const settings = {
    workerFactory: () => spawnWorkerThread(entryPath, { name: 'orca-foreign-sqlite-reader' }),
    log: (message: string) => console.warn(message)
  }
  return {
    conversation: new ForeignSqliteReaderLane(
      'agyConversationDb',
      parseAgyConversationDbResult,
      agyConversationDbReadFailure,
      {
        ...settings,
        timeoutMs: READ_TIMEOUT_MS.agyConversationDb,
        idleTeardownMs: DEFAULT_IDLE_TEARDOWN_MS
      }
    ),
    rewrite: new ForeignSqliteReaderLane(
      'agyForkRewrite',
      parseAgyForkRewriteResult,
      agyForkRewriteFailure,
      {
        ...settings,
        timeoutMs: READ_TIMEOUT_MS.agyForkRewrite,
        idleTeardownMs: 15_000,
        writeBarrier: true
      }
    )
  }
}

async function resolveEntryPathAsync(): Promise<string | null> {
  if (resolvedEntryPath) {
    return resolvedEntryPath
  }
  const layout = currentWorkerEntryLayout(__dirname)
  if (layout.isPackaged && layout.resourcesPath) {
    resolvedEntryPath = resolveWorkerThreadEntryPath(layout, FOREIGN_SQLITE_READER_ENTRY_FILENAME)
    return resolvedEntryPath
  }
  resolvedEntryPath = await locateForeignSqliteReaderEntry(layout.moduleDir)
  return resolvedEntryPath
}

async function getAgySqliteLanes(): Promise<typeof sharedLanes> {
  if (sharedLanes) {
    return sharedLanes
  }
  const entryPath = await resolveEntryPathAsync()
  return entryPath ? (sharedLanes ??= createAgySqliteLanes(entryPath)) : undefined
}

export async function readAgyConversationDbInWorker(
  query: AgyConversationDbQuery
): Promise<AgyConversationDbReadResult | null> {
  const lanes = await getAgySqliteLanes()
  const key = `${query.dbPath}:${query.fallbackMtimeMs}`
  return (
    lanes?.conversation.read(key, (id) => ({ id, kind: 'agyConversationDb', ...query })) ?? null
  )
}

export async function rewriteAgyForkedDbInWorker(query: AgyForkRewriteQuery): Promise<boolean> {
  const lanes = await getAgySqliteLanes()
  const key = `${query.targetDbPath}:${query.newSessionId}`
  return lanes?.rewrite.read(key, (id) => ({ id, kind: 'agyForkRewrite', ...query })) ?? false
}
