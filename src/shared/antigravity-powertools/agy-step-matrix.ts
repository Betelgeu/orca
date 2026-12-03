import type { AgyStepItem, AgyStepStatus } from './agy-powertools-types'

export const TWENTY_DOT_MATRIX_SIZE = 20

export type MatrixDotState = 'complete' | 'running' | 'failed' | 'skipped' | 'pending'

export type TwentyDotMatrixSummary = {
  dots: MatrixDotState[]
  completedCount: number
  runningCount: number
  failedCount: number
  totalCount: number
  percent: number
}

const STEP_STATUS_MAP: Readonly<Record<string, AgyStepStatus>> = Object.freeze({
  done: 'complete',
  completed: 'complete',
  complete: 'complete',
  in_progress: 'running',
  running: 'running',
  pending: 'pending',
  skipped: 'skipped',
  failed: 'failed',
  error: 'failed'
})

export function normalizeAgyStepStatus(raw: unknown): AgyStepStatus {
  if (typeof raw !== 'string') {
    return 'pending'
  }
  return STEP_STATUS_MAP[raw.trim().toLowerCase()] ?? 'pending'
}

export function parseAgyChecklistMarkdown(markdown: string): AgyStepItem[] {
  const lines = String(markdown || '').split(/\r?\n/)
  const parsed: { depth: number; status: AgyStepStatus; title: string }[] = []

  for (const line of lines) {
    const match = line.match(/^(\s*)[-*+]\s+\[([ xX/\-!])\]\s+(.+)/)
    if (!match) {
      continue
    }
    const marker = match[2]
    const status: AgyStepStatus =
      marker === 'x' || marker === 'X'
        ? 'complete'
        : marker === '/' || marker === '-'
          ? 'running'
          : marker === '!'
            ? 'failed'
            : 'pending'
    const title = match[3].replace(/\*\*|`/g, '').trim()
    if (title) {
      parsed.push({ depth: match[1].length, status, title })
    }
  }

  // Keep leaf tasks so parent headings do not double-count child checklist items.
  return parsed
    .filter((item, idx) => !parsed[idx + 1] || parsed[idx + 1].depth <= item.depth)
    .map(({ title, status }) => ({ title, status }))
}

export type RawUpdateStepsCall = {
  name?: unknown
  args?: unknown
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function parseAgyUpdateStepsToolCalls(calls: readonly RawUpdateStepsCall[]): AgyStepItem[] {
  let latest: AgyStepItem[] = []
  for (const call of calls) {
    const name = typeof call?.name === 'string' ? call.name : ''
    if (name !== 'update_steps' && !/(?:^|[:.])update_steps$/.test(name)) {
      continue
    }
    const args = call?.args
    let rawSteps: unknown = null
    if (isRecord(args) && 'steps' in args) {
      rawSteps = args.steps
    } else if (typeof args === 'string') {
      try {
        const decoded: unknown = JSON.parse(args)
        if (isRecord(decoded) && 'steps' in decoded) {
          rawSteps = decoded.steps
        }
      } catch {
        continue
      }
    }
    if (typeof rawSteps === 'string') {
      try {
        rawSteps = JSON.parse(rawSteps)
      } catch {
        continue
      }
    }
    if (!Array.isArray(rawSteps)) {
      continue
    }
    const items: AgyStepItem[] = []
    for (const rawItem of rawSteps) {
      if (!isRecord(rawItem)) {
        continue
      }
      const title = typeof rawItem.title === 'string' ? rawItem.title.trim() : ''
      if (!title) {
        continue
      }
      items.push({ title, status: normalizeAgyStepStatus(rawItem.status) })
    }
    if (items.length > 0) {
      latest = items
    }
  }
  return latest
}

export function buildTwentyDotMatrix(steps: readonly AgyStepItem[]): TwentyDotMatrixSummary {
  const totalCount = steps.length
  const completedCount = steps.filter(
    (s) => s.status === 'complete' || s.status === 'skipped'
  ).length
  const runningCount = steps.filter((s) => s.status === 'running').length
  const failedCount = steps.filter((s) => s.status === 'failed').length

  if (totalCount === 0) {
    return {
      dots: Array.from({ length: TWENTY_DOT_MATRIX_SIZE }, () => 'pending'),
      completedCount: 0,
      runningCount: 0,
      failedCount: 0,
      totalCount: 0,
      percent: 0
    }
  }

  const percent = Math.round((completedCount / totalCount) * 100)
  const dots: MatrixDotState[] = []

  // Map each of the 20 matrix positions proportionally to the ordered checklist items.
  for (let i = 0; i < TWENTY_DOT_MATRIX_SIZE; i += 1) {
    const stepIndex = Math.min(
      totalCount - 1,
      Math.floor((i * totalCount) / TWENTY_DOT_MATRIX_SIZE)
    )
    const status = steps[stepIndex].status
    dots.push(status)
  }

  // Ensure at least one running/failed dot is visible when present even with many steps.
  if (runningCount > 0 && !dots.includes('running')) {
    const idx = Math.min(
      TWENTY_DOT_MATRIX_SIZE - 1,
      Math.round((completedCount / totalCount) * (TWENTY_DOT_MATRIX_SIZE - 1))
    )
    dots[idx] = 'running'
  }
  if (failedCount > 0 && !dots.includes('failed')) {
    dots[TWENTY_DOT_MATRIX_SIZE - 1] = 'failed'
  }

  return {
    dots,
    completedCount,
    runningCount,
    failedCount,
    totalCount,
    percent
  }
}
