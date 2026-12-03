export type MaskedMarkdownToken = {
  index: number
  placeholder: string
  value: string
  kind: 'fenced-code' | 'inline-code' | 'url' | 'file-path'
}

const FENCE_OPEN_RE = /^([ \t]*)(`{3,}|~{3,})([^\n]*)$/
const INLINE_CODE_RE = /(`+)([^\n]*?)\1/g
const URL_RE = /https?:\/\/[^\s<>"'`\])]+/g
const FILE_PATH_RE =
  /(?<![A-Za-z0-9_.:])(?:(?:\.\.?|~)\/[^\s"'`<>),;:!?]+|\/(?:Users|home|etc|var|tmp|opt|usr|bin|lib|src|app|Applications|Library)(?:\/[^\s"'`<>),;:!?]+)+|(?:[A-Za-z0-9_.-]+\/)+[A-Za-z0-9_.-]+\.[A-Za-z][A-Za-z0-9]{0,7})(?![A-Za-z0-9_/-])/g

export function maskTechnicalMarkdown(text: string): {
  masked: string
  tokens: MaskedMarkdownToken[]
} {
  const input = String(text ?? '')
  if (!input) {
    return { masked: '', tokens: [] }
  }

  const usedIndices = new Set<number>()
  for (const match of input.matchAll(/\{\{\s*(\d+)\s*\}\}/g)) {
    usedIndices.add(Number(match[1]))
  }

  let nextIdx = 0
  const tokens: MaskedMarkdownToken[] = []
  const register = (value: string, kind: MaskedMarkdownToken['kind']): string => {
    while (usedIndices.has(nextIdx)) {
      nextIdx += 1
    }
    const index = nextIdx
    usedIndices.add(index)
    nextIdx += 1
    const placeholder = `{{${index}}}`
    tokens.push({ index, placeholder, value, kind })
    return placeholder
  }

  const lines = input.split('\n')
  const outLines: string[] = []
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    const openMatch = FENCE_OPEN_RE.exec(line)
    if (openMatch) {
      const fenceChar = openMatch[2][0]
      const fenceLen = openMatch[2].length
      const closeRe = new RegExp(`^[ \\t]*${fenceChar}{${fenceLen},}[ \\t]*\\r?$`)
      const blockLines = [line]
      i += 1
      while (i < lines.length) {
        blockLines.push(lines[i])
        if (closeRe.test(lines[i])) {
          i += 1
          break
        }
        i += 1
      }
      outLines.push(register(blockLines.join('\n'), 'fenced-code'))
      continue
    }
    outLines.push(line)
    i += 1
  }

  let masked = outLines.join('\n')
  masked = masked.replace(INLINE_CODE_RE, (match) => register(match, 'inline-code'))
  masked = masked.replace(URL_RE, (match) => register(match, 'url'))
  masked = masked.replace(FILE_PATH_RE, (match) => register(match, 'file-path'))
  return { masked, tokens }
}

export function unmaskTechnicalMarkdown(
  text: string,
  tokens: readonly MaskedMarkdownToken[]
): { text: string; intact: boolean; missingCount: number } {
  const input = String(text ?? '')
  if (tokens.length === 0) {
    return { text: input, intact: true, missingCount: 0 }
  }
  const byIndex = new Map<number, MaskedMarkdownToken>()
  for (const token of tokens) {
    byIndex.set(token.index, token)
  }
  const restoredSet = new Set<number>()
  const restored = input.replace(
    /(?:\{\s*\{|｛\s*｛)\s*(\d+)\s*(?:\}\s*\}|｝\s*｝)/g,
    (full, rawIdx: string) => {
      const idx = Number(rawIdx)
      const entry = byIndex.get(idx)
      if (!entry) {
        return full
      }
      restoredSet.add(idx)
      return entry.value
    }
  )
  const missingCount = tokens.length - restoredSet.size
  return { text: restored, intact: missingCount === 0, missingCount }
}

const PREFIX_LABEL_RE =
  /^(?:(?:next|suggested|recommended|predicted)\s+(?:user\s+)?(?:prompt|message|question|follow[- ]?up|step)|follow[- ]?up|suggestion|prompt|下一步(?:建议|提问|指令)?|建议(?:提问|输入)?|追问)\s*[:：-]\s*/i
const BULLET_PREFIX_RE = /^(?:[-*+>]|•|\d+[.)、])\s+/
const REFUSAL_RE =
  /^(?:i\s+(?:cannot|can't)|as\s+an\s+ai|sorry,?\s+i\b|no\s+suggestion|抱歉|无法预测)/i

export function sanitizePredictedIntent(rawText: string, maxLength = 90): string {
  const firstLine = String(rawText ?? '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .find(Boolean)
  if (!firstLine) {
    return ''
  }
  let cleaned = firstLine
    .replace(BULLET_PREFIX_RE, '')
    .replace(PREFIX_LABEL_RE, '')
    .replace(/^["'`「『“]+|["'`」』”]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!cleaned || REFUSAL_RE.test(cleaned)) {
    return ''
  }
  if (cleaned.length > maxLength) {
    cleaned = cleaned.slice(0, maxLength).trimEnd()
  }
  return cleaned
}

export function deriveHeuristicNextIntent(
  turns: readonly { role: 'user' | 'assistant'; text: string }[],
  currentDraft: string,
  language = 'en'
): string {
  const draft = currentDraft.trim()
  const isZh = /^zh/i.test(language)
  const lastAssistant = turns.findLast((t) => t.role === 'assistant')?.text ?? ''
  const lastUser = turns.findLast((t) => t.role === 'user')?.text ?? ''
  const combined = `${lastUser}\n${lastAssistant}`.toLowerCase()

  if (draft.length > 0) {
    const lowerDraft = draft.toLowerCase()
    if (lowerDraft.startsWith('run ') && !lowerDraft.includes('test')) {
      return `${draft} tests and summarize any failures`
    }
    if (lowerDraft.startsWith('fix ') && draft.length < 24) {
      return `${draft} and add a regression check`
    }
    if (lowerDraft.startsWith('add ') && draft.length < 24) {
      return `${draft} with full type safety and unit tests`
    }
    if (lowerDraft.startsWith('检查') && draft.length < 10) {
      return `${draft}并运行相关单元测试验证`
    }
    if (lowerDraft.startsWith('修复') && draft.length < 10) {
      return `${draft}并补充回归测试`
    }
    return ''
  }

  if (/(?:fail|error|exception|stack trace|broken|failing)/i.test(combined)) {
    return isZh
      ? '定位失败根因并给出最小修复方案'
      : 'Diagnose the root cause and apply the minimal fix'
  }
  if (/(?:plan|architecture|design|proposal|approach)/i.test(combined)) {
    return isZh
      ? '按这个方案开始实现并补充核心单元测试'
      : 'Implement this plan and verify with targeted tests'
  }
  if (/(?:implement|created|updated|modified|added|changed|refactored)/i.test(combined)) {
    return isZh
      ? '运行类型检查和测试，确认没有回归问题'
      : 'Run typecheck and tests to verify there are no regressions'
  }
  if (/(?:test.*pass|all tests|verified|check:changed)/i.test(combined)) {
    return isZh ? '整理改动摘要并准备提交记录' : 'Summarize the changes and prepare a clean commit'
  }
  if (lastAssistant.trim().length > 0) {
    return isZh ? '继续下一步并验证改动效果' : 'Continue with the next step and verify the changes'
  }
  return ''
}
