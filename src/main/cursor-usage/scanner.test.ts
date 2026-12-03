import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import SyncDatabase, { isSqliteAvailable } from '../sqlite/sync-database'
import { parseCursorWorkspaceUri } from './cursor-source-discovery'
import { scanCursorUsageSources } from './scanner'
import {
  buildCursorUsageBreakdownRows,
  buildCursorUsageRecentSessions,
  buildCursorUsageSummary
} from './snapshot-rollups'
import {
  filterUsageDaily,
  filterUsageSessions
} from '../usage/reporting/range-query/usage-scope-filters'

const tempDirs: string[] = []
function makeTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'orca-cursor-usage-test-'))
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

describe('cursor usage scanner', () => {
  it('parses local file:// and vscode-remote:// workspace URIs cleanly', () => {
    const local = parseCursorWorkspaceUri(pathToFileURL('/Users/tester/repo/demo').href)
    expect(local?.cwd).toBe('/Users/tester/repo/demo')
    expect(local?.projectLabel).toBe('demo')

    const remote = parseCursorWorkspaceUri('vscode-remote://ssh-remote%2Bh20/home/dev/repo/sglang')
    expect(remote?.cwd).toBeNull()
    expect(remote?.projectLabel).toBe('sglang (h20)')
  })

  it.skipIf(!isSqliteAvailable())(
    'scans Cursor state.vscdb, ACP store.db, and transcripts with priority deduplication and transparent tokenSource',
    async () => {
      const root = makeTempDir()
      const userDir = join(root, 'Cursor', 'User')
      const globalStorageDir = join(userDir, 'globalStorage')
      const wsStorageDir = join(userDir, 'workspaceStorage')
      const cliRoot = join(root, '.cursor')
      const worktreeDir = join(root, 'worktree-cursor')
      mkdirSync(globalStorageDir, { recursive: true })
      mkdirSync(join(wsStorageDir, 'ws-local'), { recursive: true })
      mkdirSync(join(wsStorageDir, 'ws-remote'), { recursive: true })
      mkdirSync(worktreeDir, { recursive: true })

      writeFileSync(
        join(wsStorageDir, 'ws-local', 'workspace.json'),
        JSON.stringify({ folder: pathToFileURL(worktreeDir).href })
      )
      writeFileSync(
        join(wsStorageDir, 'ws-remote', 'workspace.json'),
        JSON.stringify({ folder: 'vscode-remote://ssh-remote%2Bh20/home/dev/repo/afd-plugin' })
      )

      const now = Date.parse('2026-12-03T12:00:00.000Z')
      const stateDbPath = join(globalStorageDir, 'state.vscdb')
      const stateDb = new SyncDatabase(stateDbPath)
      try {
        stateDb.exec(`
          CREATE TABLE cursorDiskKV (key TEXT UNIQUE ON CONFLICT REPLACE, value BLOB);
          CREATE TABLE composerHeaders (composerId TEXT PRIMARY KEY, workspaceId TEXT, createdAt INTEGER, lastUpdatedAt INTEGER);
        `)
        const insertKv = stateDb.prepare('INSERT INTO cursorDiskKV (key, value) VALUES (?, ?)')
        const insertHeader = stateDb.prepare(
          'INSERT INTO composerHeaders (composerId, workspaceId, createdAt, lastUpdatedAt) VALUES (?, ?, ?, ?)'
        )

        // 1. Draft composer (must be skipped)
        insertKv.run(
          'composerData:empty-state-draft',
          JSON.stringify({ isDraft: true, contextTokensUsed: 999999, createdAt: now })
        )

        // 2. Context-only composer on remote workspace
        insertHeader.run('comp-context', 'ws-remote', now - 120_000, now - 60_000)
        insertKv.run(
          'composerData:comp-context',
          JSON.stringify({
            name: 'Remote debug',
            createdAt: now - 120_000,
            lastUpdatedAt: now - 60_000,
            modelConfig: { modelName: 'grok-4.7' },
            contextTokensUsed: 85_000,
            workspaceIdentifier: { id: 'ws-remote' }
          })
        )
        insertKv.run(
          'bubbleId:comp-context:b1',
          JSON.stringify({ type: 1, tokenCount: { inputTokens: 0, outputTokens: 0 } })
        )
        insertKv.run(
          'bubbleId:comp-context:b2',
          JSON.stringify({ type: 1, tokenCount: { inputTokens: 0, outputTokens: 0 } })
        )
        insertKv.run(
          'bubbleId:comp-context:b3',
          JSON.stringify({ type: 2, tokenCount: { inputTokens: 0, outputTokens: 0 } })
        )

        // 3. Exact-token composer in Orca worktree
        insertHeader.run('comp-exact', 'ws-local', now - 300_000, now - 10_000)
        insertKv.run(
          'composerData:comp-exact',
          JSON.stringify({
            name: 'Local exact',
            createdAt: now - 300_000,
            lastUpdatedAt: now - 10_000,
            modelConfig: { modelName: 'claude-opus-5' },
            contextTokensUsed: 50_000,
            workspaceIdentifier: { id: 'ws-local' }
          })
        )
        insertKv.run(
          'bubbleId:comp-exact:b1',
          JSON.stringify({ type: 1, tokenCount: { inputTokens: 12_000, outputTokens: 3_000 } })
        )
      } finally {
        stateDb.close()
      }

      // 4. Duplicate transcript for comp-context (must be deduplicated because state.vscdb owns it!)
      const dupTranscriptDir = join(
        cliRoot,
        'projects',
        'demo-proj',
        'agent-transcripts',
        'comp-context'
      )
      mkdirSync(dupTranscriptDir, { recursive: true })
      writeFileSync(
        join(dupTranscriptDir, 'comp-context.jsonl'),
        `${JSON.stringify({ role: 'user', usage: { input_tokens: 999, output_tokens: 999 } })}\n`
      )

      // 5. Unique ACP session in Orca worktree
      const acpSessionDir = join(cliRoot, 'acp-sessions', 'acp-unique-1')
      mkdirSync(acpSessionDir, { recursive: true })
      writeFileSync(
        join(acpSessionDir, 'meta.json'),
        JSON.stringify({ cwd: worktreeDir, title: 'ACP Task' })
      )
      const acpDb = new SyncDatabase(join(acpSessionDir, 'store.db'))
      try {
        acpDb.exec(
          'CREATE TABLE blobs (id TEXT PRIMARY KEY, data BLOB); CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT);'
        )
        const hexMeta = Buffer.from(JSON.stringify({ createdAt: now - 180_000 }), 'utf8').toString(
          'hex'
        )
        acpDb.prepare('INSERT INTO meta (key, value) VALUES (?, ?)').run('0', hexMeta)
        acpDb.prepare('INSERT INTO blobs (id, data) VALUES (?, ?)').run(
          's1',
          Buffer.from(
            JSON.stringify({
              role: 'system',
              content: 'You are powered by Grok 4.7. Help the user.'
            })
          )
        )
        acpDb
          .prepare('INSERT INTO blobs (id, data) VALUES (?, ?)')
          .run('u1', Buffer.from(JSON.stringify({ role: 'user', content: 'hi' })))
        acpDb
          .prepare('INSERT INTO blobs (id, data) VALUES (?, ?)')
          .run('u2', Buffer.from(JSON.stringify({ role: 'user', content: 'next' })))
      } finally {
        acpDb.close()
      }

      const worktrees = [
        { repoId: 'repo-c', worktreeId: 'wt-c', path: worktreeDir, displayName: 'Cursor Worktree' }
      ]

      const scan = await scanCursorUsageSources(worktrees, [], undefined, {
        stateDbPaths: [stateDbPath],
        cliRoot
      })

      const allDaily = filterUsageDaily(scan.dailyAggregates, 'all', 'all')
      const allSessions = filterUsageSessions(scan.sessions, 'all', 'all')
      const summaryAll = buildCursorUsageSummary('all', 'all', allDaily, allSessions)

      // 3 unique sessions (comp-context, comp-exact, acp-unique-1); draft & duplicate transcript ignored
      expect(summaryAll.sessions).toBe(3)
      // Turn counts: comp-context=2 user turns + comp-exact=1 + acp-unique-1=2 = 5
      expect(summaryAll.events).toBe(5)
      // Tokens: comp-context=85k input + comp-exact=12k in / 3k out + acp-unique-1=0 (never fabricated)
      expect(summaryAll.inputTokens).toBe(97_000)
      expect(summaryAll.outputTokens).toBe(3_000)
      expect(summaryAll.totalTokens).toBe(100_000)
      expect(summaryAll.estimatedCostUsd).toBeNull()
      expect(summaryAll.tokenSource).toBe('mixed')
      expect(summaryAll.topModel).toBe('grok-4.7')
      expect(summaryAll.topProject).toBe('afd-plugin (h20)')

      // Orca scope contains comp-exact + acp-unique-1 (both in worktreeDir)
      const orcaDaily = filterUsageDaily(scan.dailyAggregates, 'orca', 'all')
      const orcaSessions = filterUsageSessions(scan.sessions, 'orca', 'all')
      const summaryOrca = buildCursorUsageSummary('orca', 'all', orcaDaily, orcaSessions)
      expect(summaryOrca.sessions).toBe(2)
      expect(summaryOrca.events).toBe(3)
      expect(summaryOrca.totalTokens).toBe(15_000)
      expect(summaryOrca.tokenSource).toBe('exact')

      const models = buildCursorUsageBreakdownRows('model', 'all', allDaily, allSessions)
      expect(models.map((row) => row.label)).toEqual(['grok-4.7', 'claude-opus-5', 'Grok 4.7'])
      const recent = buildCursorUsageRecentSessions(allSessions, 10)
      expect(recent).toHaveLength(3)
    }
  )
})
