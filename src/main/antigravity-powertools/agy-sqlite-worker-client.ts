import type { Worker } from 'node:worker_threads'
import { spawnWorkerThread } from '../worker-threads/worker-thread-spawn'
import {
  currentWorkerEntryLayout,
  resolveWorkerThreadEntryPath
} from '../worker-threads/worker-thread-entry-path'
import { ForeignSqliteReaderClient } from '../foreign-sqlite-readers/foreign-sqlite-reader-client'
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
let sharedClient: ForeignSqliteReaderClient | null = null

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

async function getAgySqliteWorkerClient(): Promise<ForeignSqliteReaderClient | null> {
  if (sharedClient) {
    return sharedClient
  }
  const entryPath = await resolveEntryPathAsync()
  if (!entryPath) {
    return null
  }
  const factory = (): Worker => spawnWorkerThread(entryPath, { name: 'orca-foreign-sqlite-reader' })
  sharedClient = new ForeignSqliteReaderClient({ workerFactory: factory })
  return sharedClient
}

export async function readAgyConversationDbInWorker(
  query: AgyConversationDbQuery
): Promise<AgyConversationDbReadResult | null> {
  const client = await getAgySqliteWorkerClient()
  if (!client) {
    return null
  }
  return client.readAgyConversationDb(query)
}

export async function rewriteAgyForkedDbInWorker(query: AgyForkRewriteQuery): Promise<boolean> {
  const client = await getAgySqliteWorkerClient()
  if (!client) {
    return false
  }
  return client.rewriteAgyForkedDb(query)
}
