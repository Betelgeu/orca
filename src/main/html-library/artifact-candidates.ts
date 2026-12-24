import { homedir } from 'node:os'
import { isAbsolute, join, parse, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { AgentJournalRenderItem } from '../../shared/agent-session/journal/agent-session-journal-types'
import { parseNativeChatVisualDirectiveLine } from '../../shared/native-chat/visuals/native-chat-visual-directive'
import { nativeChatAttachmentPaths } from '../../shared/native-chat/attachments/native-chat-text-attachment-references'
import type { HtmlSourceKind } from '../../shared/html-library/html-library'
import { artifactCategory } from '../../shared/html-library/html-library'
import { parseAgentSessionAttachmentStorePath } from '../native-chat/agent-session-attachments/agent-session-attachment-references'

type Candidate = { path: string; root: string; kind: HtmlSourceKind }

export function isNoise(path: string): boolean {
  const parts = path.split(/[\\/]/)
  return (
    parts.some((part) => /^\.(?!\.$)|^(?:node_modules|dist|build|coverage)$/i.test(part)) ||
    /(?:^|[\\/])(?:pnpm-lock\.yaml|package-lock\.json|yarn\.lock|.*\.lock|.*\.tmp|.*\.crash|.*\.log)$/i.test(
      path
    )
  )
}

function isDeliverable(path: string): boolean {
  return (
    /^(?:artifacts?|deliverables?|reports?|screenshots?|outputs?)(?:[\\/]|$)/i.test(path) ||
    (!/[\\/]/.test(path) && /^report(?:[-_.]|$)/i.test(path))
  )
}

export function htmlCandidates(
  item: AgentJournalRenderItem,
  scratch: string,
  attachments: string,
  launchDirectory?: string
): Candidate[] {
  const result: Candidate[] = []
  const add = (path: string, root: string, kind: HtmlSourceKind): void => {
    if (result.length < 32 && !result.some((r) => r.path === path)) {
      result.push({ path, root, kind })
    }
  }
  const attachment = (path: string): void => {
    if (parseAgentSessionAttachmentStorePath(attachments, path)) {
      add(path, attachments, 'attachment')
    }
  }
  const project = (path: string, delivered = false): void => {
    if (path.startsWith('file://')) {
      try {
        path = fileURLToPath(path)
      } catch {
        return
      }
    }
    if (/^[a-z]+:\/\//i.test(path)) {
      return
    }
    if (isAbsolute(path) && parseAgentSessionAttachmentStorePath(attachments, path)) {
      attachment(path)
      return
    }
    if (isAbsolute(path)) {
      const scratchRelative = relative(scratch, path)
      if (
        scratchRelative &&
        !isAbsolute(scratchRelative) &&
        !scratchRelative.startsWith('..') &&
        !isNoise(scratchRelative)
      ) {
        add(path, scratch, 'session')
        return
      }
    }
    if (
      !launchDirectory ||
      !isAbsolute(launchDirectory) ||
      resolve(launchDirectory) === resolve(homedir()) ||
      resolve(launchDirectory) === parse(launchDirectory).root
    ) {
      return
    }
    const absolute = resolve(launchDirectory, path)
    const relativePath = relative(launchDirectory, absolute)
    if (
      !relativePath ||
      relativePath.startsWith('..') ||
      isAbsolute(relativePath) ||
      isNoise(relativePath)
    ) {
      return
    }
    if (delivered || isDeliverable(relativePath)) {
      add(absolute, launchDirectory, 'session')
    }
  }
  const body = item.body
  if (body.kind === 'diff') {
    for (const path of body.paths ?? [body.path]) {
      project(path)
    }
  }
  if (
    body.kind === 'tool-call' &&
    body.state === 'completed' &&
    /imagegen|image_gen|generate.?image/i.test(body.name)
  ) {
    for (const path of body.outputImagePaths ?? []) {
      attachment(path)
    }
  }
  if (
    body.kind === 'tool-call' &&
    body.state === 'completed' &&
    /write|edit|patch|create/i.test(body.name) &&
    body.input &&
    typeof body.input === 'object'
  ) {
    for (const [key, value] of Object.entries(body.input)) {
      if (
        ['path', 'file_path', 'filePath', 'filename'].includes(key) &&
        typeof value === 'string'
      ) {
        project(value)
      }
    }
  }
  if (body.kind === 'message') {
    for (const block of body.blocks) {
      if (block.type === 'image-ref' && block.path) {
        attachment(block.path)
        if (body.role === 'assistant') {
          project(block.path, true)
        }
      }
      if (block.type !== 'text') {
        continue
      }
      for (const path of nativeChatAttachmentPaths(block.text)) {
        attachment(path)
      }
      if (body.role !== 'assistant') {
        continue
      }
      for (const line of block.text.split('\n')) {
        const visual = parseNativeChatVisualDirectiveLine(line)
        if (visual) {
          add(join(scratch, visual.file), scratch, 'visual')
        }
      }
      for (const match of block.text.matchAll(
        /\]\(<?([^)>\n]+)>?\)|`([^`\n]+\.[a-z0-9]{1,10})`|(?:^|\s)(file:\/\/[^\s<>)]+)/gi
      )) {
        const path = match[1] ?? match[2] ?? match[3]
        if (path && (match[1] || match[3] || artifactCategory(path) !== 'other')) {
          project(
            path,
            Boolean(match[1] || match[3]) ||
              (artifactCategory(path) === 'html' && !/[\\/]/.test(path))
          )
        }
      }
    }
  }
  return result
}
