import { readFile } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import SyncDatabase, { isSqliteAvailable } from '../sqlite/sync-database'
import type { ParsedCursorSessionRecord } from './cursor-state-db-reader'

const POWERED_BY_MODEL_RE = /powered by ([A-Za-z0-9][A-Za-z0-9._ -]{1,48}?)(?:\.(?:\s|$)|\n|$)/i

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return isRecord(value) ? value : null
}

function asPositiveInt(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.round(value) : 0
}

function parseHexJson(raw: string): Record<string, unknown> | null {
  try {
    if (raw.startsWith('{')) {
      return asRecord(JSON.parse(raw))
    }
    return asRecord(JSON.parse(Buffer.from(raw, 'hex').toString('utf8')))
  } catch {
    return null
  }
}

function extractModelFromSystemPrompt(content: string): string | null {
  const match = POWERED_BY_MODEL_RE.exec(content)
  return match?.[1]?.trim() || null
}

/** Reads a Cursor ACP session (`~/.cursor/acp-sessions/<id>/store.db` + sibling `meta.json`). */
export async function readCursorAcpSessionRecord(
  storeDbPath: string,
  sessionId: string,
  fallbackMtimeMs: number
): Promise<ParsedCursorSessionRecord | null> {
  let cwd: string | null = null
  try {
    const rawMeta = await readFile(join(dirname(storeDbPath), 'meta.json'), 'utf8')
    const meta = asRecord(JSON.parse(rawMeta))
    if (typeof meta?.cwd === 'string' && meta.cwd.trim()) {
      cwd = meta.cwd.trim()
    }
  } catch {
    // Sibling meta.json is optional.
  }

  let createdAtMs = fallbackMtimeMs
  let model: string | null = null
  let userTurns = 0
  let assistantMessages = 0

  if (isSqliteAvailable()) {
    let db: SyncDatabase | null = null
    try {
      db = new SyncDatabase(storeDbPath, { readonly: true, fileMustExist: true, timeout: 500 })
      db.pragma('query_only = ON')
      try {
        const metaRow = asRecord(db.prepare("SELECT value FROM meta WHERE key = '0'").get())
        if (typeof metaRow?.value === 'string') {
          const parsedMeta = parseHexJson(metaRow.value)
          if (typeof parsedMeta?.createdAt === 'number' && Number.isFinite(parsedMeta.createdAt)) {
            createdAtMs = Math.round(parsedMeta.createdAt)
          }
        }
      } catch {
        // Optional meta row.
      }
      try {
        const rows = db.prepare('SELECT CAST(data AS TEXT) AS txt FROM blobs').all()
        for (const raw of rows) {
          const row = asRecord(raw)
          const txt = typeof row?.txt === 'string' ? row.txt : ''
          if (!txt || txt[0] !== '{') {
            continue
          }
          let blob: Record<string, unknown> | null = null
          try {
            blob = asRecord(JSON.parse(txt))
          } catch {
            continue
          }
          if (!blob) {
            continue
          }
          if (blob.role === 'system' && typeof blob.content === 'string' && !model) {
            model = extractModelFromSystemPrompt(blob.content)
          } else if (blob.role === 'user') {
            userTurns++
          } else if (blob.role === 'assistant') {
            assistantMessages++
          }
        }
      } catch {
        // Blobs table optional.
      }
    } catch {
      // Fall back to meta.json + mtime if store.db cannot be opened.
    } finally {
      try {
        db?.close()
      } catch {
        // Ignore close failures.
      }
    }
  }

  const turnCount = userTurns > 0 ? userTurns : assistantMessages > 0 ? 1 : 0
  if (turnCount === 0 && !cwd) {
    return null
  }

  return {
    sessionId,
    firstTimestampMs: Math.min(createdAtMs, fallbackMtimeMs),
    lastTimestampMs: Math.max(createdAtMs, fallbackMtimeMs),
    model,
    cwd,
    projectKey: cwd ? `path:${cwd}` : null,
    projectLabel: cwd ? basename(cwd) || cwd : null,
    turnCount: Math.max(1, turnCount),
    inputTokens: 0,
    cachedInputTokens: 0,
    outputTokens: 0,
    reasoningOutputTokens: 0,
    totalTokens: 0,
    tokenSource: 'none'
  }
}

/** Reads a Cursor CLI JSONL transcript (`~/.cursor/projects/<slug>/agent-transcripts/<id>/<id>.jsonl`). */
export async function readCursorTranscriptRecord(
  jsonlPath: string,
  sessionId: string,
  fallbackMtimeMs: number
): Promise<ParsedCursorSessionRecord | null> {
  let content: string
  try {
    content = await readFile(jsonlPath, 'utf8')
  } catch {
    return null
  }
  let userTurns = 0
  let assistantMessages = 0
  let inputTokens = 0
  let cachedInputTokens = 0
  let outputTokens = 0
  let model: string | null = null
  let firstTs = Number.POSITIVE_INFINITY
  let lastTs = 0

  for (const line of content.split('\n')) {
    if (!line.trim()) {
      continue
    }
    let record: Record<string, unknown> | null = null
    try {
      record = asRecord(JSON.parse(line))
    } catch {
      continue
    }
    if (!record) {
      continue
    }
    if (record.role === 'user') {
      userTurns++
    } else if (record.role === 'assistant') {
      assistantMessages++
    }
    if (typeof record.timestamp === 'string') {
      const parsed = Date.parse(record.timestamp)
      if (Number.isFinite(parsed)) {
        firstTs = Math.min(firstTs, parsed)
        lastTs = Math.max(lastTs, parsed)
      }
    }
    if (!model && typeof record.model === 'string' && record.model.trim()) {
      model = record.model.trim()
    }
    const usage = asRecord(record.usage) ?? asRecord(asRecord(record.message)?.usage)
    if (usage) {
      inputTokens += asPositiveInt(usage.input_tokens ?? usage.inputTokens ?? usage.prompt_tokens)
      cachedInputTokens += asPositiveInt(
        usage.cached_input_tokens ?? usage.cache_read_input_tokens ?? usage.cachedInputTokens
      )
      outputTokens += asPositiveInt(
        usage.output_tokens ?? usage.outputTokens ?? usage.completion_tokens
      )
    }
  }

  if (userTurns === 0 && assistantMessages === 0 && inputTokens === 0 && outputTokens === 0) {
    return null
  }
  const totalTokens = inputTokens + outputTokens
  const effectiveFirst = Number.isFinite(firstTs) ? firstTs : fallbackMtimeMs
  const effectiveLast = lastTs > 0 ? lastTs : fallbackMtimeMs
  const projectSlug = basename(dirname(dirname(dirname(jsonlPath))))

  return {
    sessionId,
    firstTimestampMs: Math.min(effectiveFirst, effectiveLast),
    lastTimestampMs: Math.max(effectiveFirst, effectiveLast),
    model,
    cwd: null,
    projectKey: projectSlug ? `cursor-project:${projectSlug}` : null,
    projectLabel: projectSlug && projectSlug !== 'empty-window' ? projectSlug : null,
    turnCount: Math.max(1, userTurns || assistantMessages),
    inputTokens,
    cachedInputTokens,
    outputTokens,
    reasoningOutputTokens: 0,
    totalTokens,
    tokenSource: totalTokens > 0 ? 'exact' : 'none'
  }
}
