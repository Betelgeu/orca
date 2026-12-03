import { randomUUID } from 'node:crypto'
import { copyFile, cp, mkdir, stat, unlink } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { rewriteAgyForkedDbInWorker } from '../antigravity-powertools/agy-sqlite-worker-client'
import type { AgyForkRewriteQuery } from '../foreign-sqlite-readers/readers/agy-conversation-db'

const SAFE_CONVERSATION_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/

export type AntigravityConversationForkInput = {
  conversationStore: string
  sourceSessionId: string
  title?: string
  rewriteDatabase?: (query: AgyForkRewriteQuery) => Promise<boolean> | boolean
}

export type AntigravityConversationForkResult = {
  sessionId: string
  dbPath: string
}

function assertSafeConversationId(sessionId: string): string {
  const trimmed = sessionId.trim()
  if (!SAFE_CONVERSATION_ID.test(trimmed)) {
    throw new Error('Invalid Antigravity conversation identity.')
  }
  return trimmed
}

function isWithinDirectory(rootDir: string, candidatePath: string): boolean {
  const root = resolve(rootDir)
  const target = resolve(candidatePath)
  const rel = target.slice(root.length)
  return target.startsWith(root) && (rel === '' || rel.startsWith('/') || rel.startsWith('\\'))
}

async function pathExists(filePath: string): Promise<boolean> {
  try {
    await stat(filePath)
    return true
  } catch {
    return false
  }
}

/**
 * Forks an Antigravity CLI conversation by cloning its SQLite trajectory DB and optional brain
 * folder to a fresh session UUID so the forked chat preserves full context and diverges independently.
 */
export async function forkAntigravityConversationStore(
  input: AntigravityConversationForkInput
): Promise<AntigravityConversationForkResult> {
  const sourceSessionId = assertSafeConversationId(input.sourceSessionId)
  const storeRoot = resolve(input.conversationStore)
  const conversationsDir = join(storeRoot, 'conversations')
  const sourceDbPath = join(conversationsDir, `${sourceSessionId}.db`)

  if (!isWithinDirectory(conversationsDir, sourceDbPath) || !(await pathExists(sourceDbPath))) {
    throw new Error('Antigravity conversation file was not found to fork.')
  }

  const newSessionId = randomUUID()
  const newTrajectoryId = randomUUID()
  const targetDbPath = join(conversationsDir, `${newSessionId}.db`)
  if (!isWithinDirectory(conversationsDir, targetDbPath)) {
    throw new Error('Invalid Antigravity fork destination.')
  }

  await mkdir(dirname(targetDbPath), { recursive: true })
  await copyFile(sourceDbPath, targetDbPath)

  for (const suffix of ['-wal', '-shm']) {
    const companionSrc = `${sourceDbPath}${suffix}`
    if (await pathExists(companionSrc)) {
      await copyFile(companionSrc, `${targetDbPath}${suffix}`)
    }
  }

  const rewrite = input.rewriteDatabase ?? rewriteAgyForkedDbInWorker
  try {
    const ok = await rewrite({
      targetDbPath,
      conversationStore: storeRoot,
      sourceSessionId,
      newSessionId,
      newTrajectoryId,
      ...(input.title ? { title: input.title } : {})
    })
    if (!ok) {
      throw new Error('Failed to rewrite forked Antigravity conversation metadata.')
    }
  } catch (error) {
    await unlink(targetDbPath).catch(() => undefined)
    throw error
  }

  const brainDir = join(storeRoot, 'brain')
  const sourceBrainPath = join(brainDir, sourceSessionId)
  const targetBrainPath = join(brainDir, newSessionId)
  if (
    isWithinDirectory(brainDir, sourceBrainPath) &&
    isWithinDirectory(brainDir, targetBrainPath) &&
    (await pathExists(sourceBrainPath))
  ) {
    await cp(sourceBrainPath, targetBrainPath, {
      recursive: true,
      force: true,
      filter: (src) => !src.endsWith('.lock')
    }).catch(() => undefined)
  }

  return { sessionId: newSessionId, dbPath: targetDbPath }
}
