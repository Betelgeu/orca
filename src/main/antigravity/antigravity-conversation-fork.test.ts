import { lstat, mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import SyncDatabase, { isSqliteAvailable } from '../sqlite/sync-database'
import { rewriteAgyForkedDbSync } from '../foreign-sqlite-readers/readers/agy-conversation-db'
import { forkAntigravityConversationStore } from './antigravity-conversation-fork'
import { prepareAntigravityCopySlot } from './antigravity-session-store-hooks'
import { antigravitySessionSlotDir } from './antigravity-session-store'
import { acpStructuredAgentDefinition } from '../acp/session/acp-structured-agent-definitions'
import { ANTIGRAVITY_LAUNCH_SPEC } from './antigravity-acp-launch-spec'
import { acpInitializeForkSupport } from '../acp/capabilities/acp-fork-support'
import { getAgentSlashCommands } from '../../shared/native-chat/input/commands/native-chat-slash-commands'
import {
  parseNativeChatSideChatDraft,
  withNativeChatSideChatCommands
} from '../../shared/native-chat/input/commands/native-chat-side-chat-command'
import { structuredSessionSlashCommands } from '../../shared/agent-session/view/structured-agent-session-slash-menu'
import { withNativeChatOrcaCommands } from '../../shared/native-chat/input/commands/native-chat-orca-commands'

const tempDirs: string[] = []

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()
    if (dir) {
      await rm(dir, { recursive: true, force: true })
    }
  }
})

describe('Antigravity slash commands and conversation fork', () => {
  it('exposes /btw, /side, /fork, and common AGY commands in Antigravity catalogs', () => {
    const curated = getAgentSlashCommands('antigravity').map((c) => c.name)
    expect(curated).toEqual(
      expect.arrayContaining([
        'btw',
        'side',
        'fork',
        'compact',
        'clear',
        'new',
        'status',
        'model',
        'plan',
        'goal',
        'schedule',
        'grill-me',
        'boost',
        'learn',
        'teamwork',
        'browser',
        'artifact'
      ])
    )

    const structured = structuredSessionSlashCommands(
      'antigravity',
      ['clear', 'compact'],
      undefined
    )
    const withOrca = withNativeChatOrcaCommands(structured, {
      resume: 'Open Agent Session History',
      fork: 'Fork this chat from its latest response'
    })
    const withSide = withNativeChatSideChatCommands(withOrca, {
      side: 'Ask a side question in a fork beside this chat',
      btw: 'Ask a side question in a fork beside this chat',
      argumentHint: '<question>',
      unavailableReason: null
    })

    const names = withSide.map((c) => c.name)
    expect(names.slice(0, 2)).toEqual(['side', 'btw'])
    expect(names).toContain('fork')
    expect(names).toContain('compact')
    expect(names).toContain('goal')
    expect(names).toContain('schedule')
    expect(names).toContain('grill-me')
    expect(names).toContain('boost')
    expect(names).toContain('teamwork')
    expect(names).toContain('artifact')

    expect(parseNativeChatSideChatDraft('/btw how does quota reset work?')).toEqual({
      question: 'how does quota reset work?'
    })
    expect(parseNativeChatSideChatDraft('/side check cache hit ratio')).toEqual({
      question: 'check cache hit ratio'
    })
    expect(parseNativeChatSideChatDraft('plain message')).toBeNull()
  })

  it('advertises tip fork capability for Antigravity structured sessions even when ACP omits session/fork', () => {
    const definition = acpStructuredAgentDefinition(ANTIGRAVITY_LAUNCH_SPEC)
    expect(definition.capabilities.fork).toBe('tip')
    expect(
      acpInitializeForkSupport(
        {
          protocolVersion: 1,
          agentCapabilities: { sessionCapabilities: {} }
        },
        true
      )
    ).toBe('legacy-store')
  })

  it('rejects path-traversal session IDs before touching the filesystem', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'orca-agy-fork-sec-'))
    tempDirs.push(dir)
    await expect(
      forkAntigravityConversationStore({
        conversationStore: dir,
        sourceSessionId: '../escape',
        rewriteDatabase: rewriteAgyForkedDbSync
      })
    ).rejects.toThrow(/Invalid Antigravity conversation identity/i)
  })

  it.runIf(isSqliteAvailable())(
    'clones Antigravity SQLite trajectory DB, updates cascade_id, and copies brain artifacts',
    async () => {
      const root = await mkdtemp(join(tmpdir(), 'orca-agy-fork-'))
      tempDirs.push(root)
      const dataDirectory = join(root, 'orca-data')
      const userHome = join(root, 'home')
      const geminiDir = join(userHome, '.gemini')
      const canonical = join(geminiDir, 'antigravity-cli')
      await mkdir(canonical, { recursive: true })
      const installId = '11111111-2222-4333-8444-555555555555'
      await writeFile(join(canonical, 'installation_id'), installId)
      const storeDir = antigravitySessionSlotDir(dataDirectory, 'parent')

      const sourceId = '11111111-2222-4333-8444-555555555555'
      const conversationsDir = join(storeDir, 'conversations')
      const brainDir = join(storeDir, 'brain', sourceId)
      await mkdir(conversationsDir, { recursive: true })
      await mkdir(brainDir, { recursive: true })
      await writeFile(join(brainDir, 'plan.md'), '# Original Plan\n', 'utf8')

      const sourceDbPath = join(conversationsDir, `${sourceId}.db`)
      const db = new SyncDatabase(sourceDbPath)
      db.exec(`
        CREATE TABLE trajectory_meta (
          trajectory_id TEXT PRIMARY KEY,
          cascade_id TEXT,
          trajectory_type INTEGER,
          source INTEGER
        );
        CREATE TABLE steps (
          idx INTEGER PRIMARY KEY,
          step_type INTEGER NOT NULL DEFAULT 0
        );
      `)
      db.prepare(
        'INSERT INTO trajectory_meta (trajectory_id, cascade_id, trajectory_type, source) VALUES (?, ?, ?, ?)'
      ).run('orig-traj-id', sourceId, 4, 17)
      db.prepare('INSERT INTO steps (idx, step_type) VALUES (?, ?), (?, ?)').run(0, 1, 1, 2)
      db.close()

      const copySlot = await prepareAntigravityCopySlot({
        dataDirectory,
        sourceSessionId: 'parent',
        targetSessionId: 'child',
        providerSessionId: sourceId,
        geminiDir,
        userHome,
        isOrcaOwnedHome: false,
        isGoogleLogin: true,
        clearOverrideAuthState: false
      })
      const forked = await forkAntigravityConversationStore({
        conversationStore: copySlot.slotDir,
        sourceSessionId: sourceId,
        title: 'Forked Branch',
        rewriteDatabase: rewriteAgyForkedDbSync
      })
      await copySlot.finalize(forked.sessionId)
      await copySlot.cleanup()
      expect(await readFile(join(copySlot.slotDir, 'installation_id'), 'utf8')).toBe(installId)
      expect(await readFile(join(canonical, 'installation_id'), 'utf8')).toBe(installId)
      await expect(
        lstat(join(copySlot.slotDir, 'conversations', `${sourceId}.db`))
      ).rejects.toThrow()

      expect(forked.sessionId).not.toBe(sourceId)
      const forkedDb = new SyncDatabase(forked.dbPath, { readonly: true })
      const meta = forkedDb.prepare('SELECT trajectory_id, cascade_id FROM trajectory_meta').get()
      const stepCount = forkedDb.prepare('SELECT COUNT(*) AS c FROM steps').get()
      forkedDb.close()

      expect(isRecord(meta) ? meta.cascade_id : null).toBe(forked.sessionId)
      expect(isRecord(meta) ? meta.trajectory_id : null).not.toBe('orig-traj-id')
      expect(isRecord(stepCount) ? stepCount.c : null).toBe(2)

      const origDb = new SyncDatabase(sourceDbPath, { readonly: true })
      const origMeta = origDb.prepare('SELECT trajectory_id, cascade_id FROM trajectory_meta').get()
      origDb.close()
      expect(isRecord(origMeta) ? origMeta.cascade_id : null).toBe(sourceId)
      expect(isRecord(origMeta) ? origMeta.trajectory_id : null).toBe('orig-traj-id')

      const copiedPlan = await readFile(
        join(copySlot.slotDir, 'brain', forked.sessionId, 'plan.md'),
        'utf8'
      )
      expect(copiedPlan).toBe('# Original Plan\n')
    }
  )
})
