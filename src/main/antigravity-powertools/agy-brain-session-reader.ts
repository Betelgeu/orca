import { readdir, readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { isSafeAntigravityConversationId } from '../antigravity/antigravity-brain-paths'
import type {
  AgyStepItem,
  AgySubagentEntry
} from '../../shared/antigravity-powertools/agy-powertools-types'
import { estimateAgyRequestCostUsd } from '../../shared/antigravity-powertools/agy-pricing-table'
import {
  parseAgyChecklistMarkdown,
  parseAgyUpdateStepsToolCalls,
  type RawUpdateStepsCall
} from '../../shared/antigravity-powertools/agy-step-matrix'
import { readAgyConversationDatabase } from './agy-native-database-reader'

const MAX_TRANSCRIPT_TAIL_BYTES = 256 * 1024

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function toRawUpdateStepsCall(value: unknown): RawUpdateStepsCall | null {
  if (!isRecord(value)) {
    return null
  }
  return { name: value.name, args: value.args ?? value.input }
}

export async function readNativeStepsForConversation(
  dataDirs: readonly string[],
  conversationId: string
): Promise<{ steps: AgyStepItem[]; source: 'update_steps' | 'task.md' | 'none' }> {
  if (!isSafeAntigravityConversationId(conversationId)) {
    return { steps: [], source: 'none' }
  }
  for (const dataDir of dataDirs) {
    const brainDir = join(dataDir, 'brain', conversationId)
    const transcriptPath = join(brainDir, '.system_generated', 'logs', 'transcript.jsonl')
    try {
      const st = await stat(transcriptPath)
      if (st.isFile() && st.size > 0) {
        const raw = await readFile(transcriptPath, 'utf8')
        const tail =
          raw.length > MAX_TRANSCRIPT_TAIL_BYTES ? raw.slice(-MAX_TRANSCRIPT_TAIL_BYTES) : raw
        const calls: RawUpdateStepsCall[] = []
        for (const line of tail.split('\n')) {
          if (!line.includes('update_steps')) {
            continue
          }
          try {
            const parsed: unknown = JSON.parse(line)
            if (isRecord(parsed)) {
              if (Array.isArray(parsed.tool_calls)) {
                for (const item of parsed.tool_calls) {
                  const call = toRawUpdateStepsCall(item)
                  if (call) {
                    calls.push(call)
                  }
                }
              } else if (typeof parsed.name === 'string') {
                calls.push({ name: parsed.name, args: parsed.args ?? parsed.input })
              }
            }
          } catch {
            // Skip partial JSONL line.
          }
        }
        const parsedSteps = parseAgyUpdateStepsToolCalls(calls)
        if (parsedSteps.length > 0) {
          return { steps: parsedSteps, source: 'update_steps' }
        }
      }
    } catch {
      // No transcript.jsonl in this dataDir.
    }

    const taskMdPath = join(brainDir, 'task.md')
    try {
      const markdown = await readFile(taskMdPath, 'utf8')
      const mdSteps = parseAgyChecklistMarkdown(markdown)
      if (mdSteps.length > 0) {
        return { steps: mdSteps, source: 'task.md' }
      }
    } catch {
      // No task.md in this dataDir.
    }
  }
  return { steps: [], source: 'none' }
}

export async function readNativeSubagentsForConversation(
  dataDirs: readonly string[],
  conversationId: string
): Promise<AgySubagentEntry[]> {
  if (!isSafeAntigravityConversationId(conversationId)) {
    return []
  }
  const entries: AgySubagentEntry[] = []
  for (const dataDir of dataDirs) {
    const subDir = join(dataDir, 'brain', conversationId, '.system_generated', 'subagents')
    let files: string[]
    try {
      files = await readdir(subDir)
    } catch {
      continue
    }
    for (const file of files.filter((f) => f.endsWith('.json')).slice(0, 24)) {
      const childId = file.slice(0, -5)
      if (!isSafeAntigravityConversationId(childId)) {
        continue
      }
      try {
        const metaRaw = await readFile(join(subDir, file), 'utf8')
        const parsedMeta: unknown = JSON.parse(metaRaw)
        const descriptor =
          isRecord(parsedMeta) && isRecord(parsedMeta.subagentDescriptor)
            ? parsedMeta.subagentDescriptor
            : null
        const role =
          (typeof descriptor?.role === 'string' && descriptor.role.trim()) ||
          (typeof descriptor?.typeName === 'string' && descriptor.typeName.trim()) ||
          'Subagent'
        const metaStatus = isRecord(parsedMeta) ? parsedMeta.status : ''
        const childDb = await readAgyConversationDatabase(dataDir, childId)
        const requests = childDb?.requests ?? []
        const totalTokens = requests.reduce(
          (sum, r) => sum + r.inputTokens + r.outputTokens + r.cacheReadTokens + r.cacheWriteTokens,
          0
        )
        let costSum = 0
        let priced = 0
        for (const r of requests) {
          const c = estimateAgyRequestCostUsd(r, 'standard')
          if (c !== null) {
            costSum += c
            priced += 1
          }
        }
        const rawStatus = String(metaStatus ?? '').toLowerCase()
        const status: AgySubagentEntry['status'] =
          rawStatus.includes('run') || rawStatus.includes('active')
            ? 'running'
            : rawStatus.includes('err') || rawStatus.includes('fail')
              ? 'error'
              : 'complete'
        entries.push({
          conversationId: childId,
          label: role,
          role,
          modelName: requests.at(-1)?.model || 'Antigravity',
          status,
          requestCount: requests.length,
          totalTokens,
          costUsd: priced > 0 ? Number(costSum.toFixed(4)) : null
        })
      } catch {
        // Ignore unreadable subagent descriptor.
      }
    }
  }
  return entries
}
