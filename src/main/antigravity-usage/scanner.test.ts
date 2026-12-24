import { mkdtempSync, mkdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import SyncDatabase, { isSqliteAvailable } from '../sqlite/sync-database'
import { antigravityUsageStoreDirs } from '../antigravity/antigravity-usage-store-dirs'
import { antigravitySessionSlotDir } from '../antigravity/antigravity-session-store'
import { extractPrimaryWorkspacePath } from './antigravity-database-discovery'
import { scanAntigravityUsageDatabases } from './scanner'
import {
  buildAntigravityUsageBreakdownRows,
  buildAntigravityUsageDailyPoints,
  buildAntigravityUsageRecentSessions,
  buildAntigravityUsageSummary
} from './snapshot-rollups'
import {
  filterUsageDaily,
  filterUsageSessions
} from '../usage/reporting/range-query/usage-scope-filters'

function encodeVarint(value: number): Uint8Array {
  const bytes: number[] = []
  let remaining = BigInt(value)
  do {
    let byte = Number(remaining & 0x7fn)
    remaining >>= 7n
    if (remaining > 0n) {
      byte |= 0x80
    }
    bytes.push(byte)
  } while (remaining > 0n)
  return Uint8Array.from(bytes)
}

function encodeTag(fieldNumber: number, wireType: number): Uint8Array {
  return encodeVarint((fieldNumber << 3) | wireType)
}

function concatBytes(...chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, chunk) => sum + chunk.byteLength, 0)
  const out = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    out.set(chunk, offset)
    offset += chunk.byteLength
  }
  return out
}

function varintField(fieldNumber: number, value: number): Uint8Array {
  return concatBytes(encodeTag(fieldNumber, 0), encodeVarint(value))
}

function bytesField(fieldNumber: number, payload: Uint8Array): Uint8Array {
  return concatBytes(encodeTag(fieldNumber, 2), encodeVarint(payload.byteLength), payload)
}

function stringField(fieldNumber: number, value: string): Uint8Array {
  return bytesField(fieldNumber, Buffer.from(value, 'utf8'))
}

function buildGenerationProtobuf(args: {
  requestId: string
  modelName: string
  inputTokens: number
  outputTokens: number
  cacheReadTokens: number
  cacheWriteTokens: number
  thinkingTokens: number
  stepIndex: number
}): Uint8Array {
  const usage = concatBytes(
    varintField(2, args.inputTokens),
    varintField(3, args.outputTokens),
    varintField(5, args.cacheReadTokens),
    varintField(6, args.cacheWriteTokens),
    varintField(9, args.thinkingTokens)
  )
  const reqIdEntry = concatBytes(stringField(1, 'request_id'), stringField(2, args.requestId))
  const chat = concatBytes(
    bytesField(4, usage),
    bytesField(20, reqIdEntry),
    stringField(21, args.modelName)
  )
  return concatBytes(bytesField(1, chat), varintField(2, args.stepIndex), stringField(4, 'exec-1'))
}

function buildStepMetadataProtobuf(timestampMs: number): Uint8Array {
  const seconds = Math.floor(timestampMs / 1000)
  const nanos = (timestampMs % 1000) * 1_000_000
  const ts = concatBytes(varintField(1, seconds), varintField(2, nanos))
  return bytesField(1, ts)
}

function createConversationDb(
  dbPath: string,
  entries: {
    idx: number
    timestampMs: number
    requestId: string
    modelName: string
    inputTokens: number
    outputTokens: number
    cacheReadTokens: number
    cacheWriteTokens: number
    thinkingTokens: number
  }[]
): void {
  const db = new SyncDatabase(dbPath)
  try {
    db.exec(
      'CREATE TABLE gen_metadata (idx INTEGER PRIMARY KEY, data BLOB); CREATE TABLE steps (idx INTEGER PRIMARY KEY, step_type INTEGER, metadata BLOB);'
    )
    const insertGen = db.prepare('INSERT INTO gen_metadata (idx, data) VALUES (?, ?)')
    const insertStep = db.prepare('INSERT INTO steps (idx, step_type, metadata) VALUES (?, ?, ?)')
    for (const entry of entries) {
      insertGen.run(
        entry.idx,
        buildGenerationProtobuf({
          requestId: entry.requestId,
          modelName: entry.modelName,
          inputTokens: entry.inputTokens,
          outputTokens: entry.outputTokens,
          cacheReadTokens: entry.cacheReadTokens,
          cacheWriteTokens: entry.cacheWriteTokens,
          thinkingTokens: entry.thinkingTokens,
          stepIndex: entry.idx
        })
      )
      insertStep.run(entry.idx, 1, buildStepMetadataProtobuf(entry.timestampMs))
    }
  } finally {
    db.close()
  }
}

function createSummariesDb(
  dbPath: string,
  rows: { conversationId: string; workspaceUris: string }[]
): void {
  const db = new SyncDatabase(dbPath)
  try {
    db.exec(
      'CREATE TABLE conversation_summaries (conversation_id TEXT PRIMARY KEY, workspace_uris TEXT NOT NULL);'
    )
    const stmt = db.prepare(
      'INSERT INTO conversation_summaries (conversation_id, workspace_uris) VALUES (?, ?)'
    )
    for (const row of rows) {
      stmt.run(row.conversationId, row.workspaceUris)
    }
  } finally {
    db.close()
  }
}

const tempDirs: string[] = []
function makeTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'orca-agy-usage-test-'))
  tempDirs.push(dir)
  return dir
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()
    if (dir) {
      rmSync(dir, { recursive: true, force: true })
    }
  }
})

describe('antigravity usage scanner', () => {
  it('prefers non-ephemeral workspace paths over acp-listing-sessions URIs', () => {
    const ephemeral = pathToFileURL(
      '/Users/tester/Library/Application Support/orca/acp-listing-sessions/antigravity/run-123'
    ).href
    const workspace = pathToFileURL('/Users/tester/repo/my-project').href
    expect(extractPrimaryWorkspacePath(JSON.stringify([ephemeral, workspace]))).toBe(
      '/Users/tester/repo/my-project'
    )
  })

  it.skipIf(!isSqliteAvailable())(
    'decodes SQLite protobuf telemetry, deduplicates across data dirs, attributes worktrees, and computes pricing & cache savings',
    async () => {
      const root = makeTempDir()
      const dataDirectory = join(root, 'orca-data')
      const dirPrimary = antigravitySessionSlotDir(dataDirectory, 'chat-1')
      const dirCli = join(root, '.gemini', 'antigravity-cli')
      const worktreeDir = join(root, 'worktree-alpha')
      const externalDir = join(root, 'external-proj')
      mkdirSync(join(dirPrimary, 'conversations'), { recursive: true })
      mkdirSync(join(dirCli, 'conversations'), { recursive: true })
      mkdirSync(worktreeDir, { recursive: true })
      mkdirSync(externalDir, { recursive: true })

      const tsRecent = Date.parse('2026-12-03T11:00:00.000Z')
      const tsEarlier = tsRecent - 600_000

      // Primary conversation in an Orca worktree: Gemini 4 Neon (input $3/M, cacheRead $0.15/M, output $15/M)
      createConversationDb(join(dirPrimary, 'conversations', 'conv-1.db'), [
        {
          idx: 0,
          timestampMs: tsEarlier,
          requestId: 'req-shared-1',
          modelName: 'Gemini 4 Neon (High)',
          inputTokens: 100_000,
          outputTokens: 20_000,
          cacheReadTokens: 400_000,
          cacheWriteTokens: 0,
          thinkingTokens: 5_000
        }
      ])
      createSummariesDb(join(dirPrimary, 'conversation_summaries.db'), [
        {
          conversationId: 'conv-1',
          workspaceUris: JSON.stringify([pathToFileURL(worktreeDir).href])
        }
      ])

      // Second dir duplicates req-shared-1 AND adds a unique unpriced external request
      createConversationDb(join(dirCli, 'conversations', 'conv-2.db'), [
        {
          idx: 0,
          timestampMs: tsEarlier,
          requestId: 'req-shared-1',
          modelName: 'Gemini 4 Neon (High)',
          inputTokens: 100_000,
          outputTokens: 20_000,
          cacheReadTokens: 400_000,
          cacheWriteTokens: 0,
          thinkingTokens: 5_000
        },
        {
          idx: 1,
          timestampMs: tsRecent,
          requestId: 'req-unique-2',
          modelName: 'Custom Experimental Model',
          inputTokens: 10_000,
          outputTokens: 2_000,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          thinkingTokens: 0
        }
      ])
      createSummariesDb(join(dirCli, 'conversation_summaries.db'), [
        {
          conversationId: 'conv-2',
          workspaceUris: JSON.stringify([pathToFileURL(externalDir).href])
        }
      ])

      const worktrees = [
        {
          repoId: 'repo-1',
          worktreeId: 'wt-1',
          path: worktreeDir,
          displayName: 'Orca Alpha'
        }
      ]

      const dataDirs = await antigravityUsageStoreDirs(dataDirectory, { HOME: root })
      expect(dataDirs.slice(0, 2)).toEqual([dirPrimary, dirCli])
      const firstScan = await scanAntigravityUsageDatabases(worktrees, [], undefined, {
        dataDirs
      })

      // Exact deduplication: only 2 unique requests counted (req-shared-1 + req-unique-2)
      const allDaily = filterUsageDaily(firstScan.dailyAggregates, 'all', 'all')
      const allSessions = filterUsageSessions(firstScan.sessions, 'all', 'all')
      const summaryAll = buildAntigravityUsageSummary('all', 'all', allDaily, allSessions)

      expect(summaryAll.sessions).toBe(2)
      expect(summaryAll.events).toBe(2)
      // conv-1: input=100k+400k=500k, output=20k, cached=400k, reasoning=5k; conv-2: input=10k, output=2k
      expect(summaryAll.inputTokens).toBe(510_000)
      expect(summaryAll.cachedInputTokens).toBe(400_000)
      expect(summaryAll.outputTokens).toBe(22_000)
      expect(summaryAll.reasoningOutputTokens).toBe(5_000)
      expect(summaryAll.totalTokens).toBe(532_000)
      // Gemini 4 Neon cost: (100k*3 + 400k*0.15 + 20k*15) / 1M = (0.30 + 0.06 + 0.30) = 0.66
      expect(summaryAll.estimatedCostUsd).toBeCloseTo(0.66, 6)
      // Cache savings: 400k * (3 - 0.15) / 1M = 1.14
      expect(summaryAll.estimatedCacheSavingsUsd).toBeCloseTo(1.14, 6)
      expect(summaryAll.hasUnpricedModels).toBe(true)
      expect(summaryAll.topModel).toBe('Gemini 4 Neon (High)')
      expect(summaryAll.topProject).toBe('Orca Alpha')

      // Orca scope includes only worktree-alpha (conv-1)
      const orcaDaily = filterUsageDaily(firstScan.dailyAggregates, 'orca', 'all')
      const orcaSessions = filterUsageSessions(firstScan.sessions, 'orca', 'all')
      const summaryOrca = buildAntigravityUsageSummary('orca', 'all', orcaDaily, orcaSessions)
      expect(summaryOrca.sessions).toBe(1)
      expect(summaryOrca.events).toBe(1)
      expect(summaryOrca.totalTokens).toBe(520_000)
      expect(summaryOrca.hasUnpricedModels).toBe(false)

      const modelRows = buildAntigravityUsageBreakdownRows('model', 'all', allDaily, allSessions)
      expect(modelRows).toHaveLength(2)
      expect(modelRows[0].label).toBe('Gemini 4 Neon (High)')
      expect(modelRows[0].estimatedCostUsd).toBeCloseTo(0.66, 6)

      const dailyPoints = buildAntigravityUsageDailyPoints(allDaily)
      expect(dailyPoints.length).toBeGreaterThanOrEqual(1)
      const recentRows = buildAntigravityUsageRecentSessions(allSessions, 5)
      expect(recentRows).toHaveLength(2)

      // Incremental rescan reuses cached databases without recounting
      let scannedCount = 0
      const secondScan = await scanAntigravityUsageDatabases(
        worktrees,
        firstScan.processedDatabases,
        (count) => {
          scannedCount += count
        },
        { dataDirs }
      )
      expect(scannedCount).toBe(0)
      expect(secondScan.sessions).toHaveLength(2)
    }
  )
})
