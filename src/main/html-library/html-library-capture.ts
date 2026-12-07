import { homedir } from 'node:os'
import { isAbsolute, join, parse, resolve } from 'node:path'
import { readdir, realpath } from 'node:fs/promises'
import type { AgentJournalRenderItem } from '../../shared/agent-session/journal/agent-session-journal-types'
import { LOCAL_EXECUTION_HOST_ID } from '../../shared/execution-host/execution-host'
import { parseNativeChatVisualDirectiveLine } from '../../shared/native-chat/visuals/native-chat-visual-directive'
import { nativeChatAttachmentPaths } from '../../shared/native-chat/attachments/native-chat-text-attachment-references'
import { isPersonWorkspaceKey } from '../../shared/workspace/identity/person-workspace-key'
import { workspaceKeyOfRow } from '../../shared/workspace/identity/workspace-scope'
import type { HtmlSourceKind } from '../../shared/html-library/html-library'
import { tagKey } from '../../shared/tags/tags'
import { botItemMailOwner } from '../../shared/bots/bot-item-owner'
import { nativeChatScratchFolderFor } from '../native-chat/conversation-files/native-chat-scratch-folder'
import {
  agentSessionAttachmentStoreRoot,
  parseAgentSessionAttachmentStorePath
} from '../native-chat/agent-session-attachments/agent-session-attachment-references'
import { getProfileUserDataPath } from '../orca-profiles/profile-storage-paths'
import {
  getStructuredAgentSessionHost,
  onStructuredAgentSessionHostChanged
} from '../native-chat/agent-session-wire/host/structured-agent-session-registry'
import type { StructuredAgentSessionHost } from '../native-chat/agent-session-wire/host/structured-agent-session-host'
import type { HtmlLibraryStore } from './html-library-store'
import { HtmlLibrarySourceMonitor } from './html-library-source-monitor'

type Candidate = { path: string; root: string; kind: HtmlSourceKind }

export function htmlCandidates(
  item: AgentJournalRenderItem,
  scratch: string,
  attachments: string,
  launchDirectory?: string
): Candidate[] {
  const result: Candidate[] = []
  const add = (path: string, root: string, kind: HtmlSourceKind): void => {
    if (/\.html$/i.test(path) && result.length < 32 && !result.some((r) => r.path === path)) {
      result.push({ path, root, kind })
    }
  }
  const project = (path: string): void => {
    if (
      !launchDirectory ||
      !isAbsolute(launchDirectory) ||
      resolve(launchDirectory) === resolve(homedir()) ||
      resolve(launchDirectory) === parse(launchDirectory).root
    ) {
      return
    }
    add(resolve(launchDirectory, path), launchDirectory, 'session')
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
      if (block.type !== 'text') {
        continue
      }
      for (const path of nativeChatAttachmentPaths(block.text)) {
        if (parseAgentSessionAttachmentStorePath(attachments, path)) {
          add(path, attachments, 'attachment')
        }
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
      for (const match of block.text.matchAll(/`([^`\n]+\.html)`|\]\(([^)\n]+\.html)\)/gi)) {
        const path = match[1] ?? match[2]
        if (path && !/^[a-z]+:\/\//i.test(path)) {
          project(path)
        }
      }
    }
  }
  return result
}

export class HtmlLibraryCapture {
  private host: StructuredAgentSessionHost | null = null
  private unsubscribe: (() => void) | undefined
  private unwatch: (() => void) | undefined
  private timer: ReturnType<typeof setTimeout> | undefined
  private scanDelay = 60_000
  private pending = new Set<string>()
  private draining = false
  private stopped = false

  private readonly monitor: HtmlLibrarySourceMonitor

  constructor(
    private readonly library: HtmlLibraryStore,
    private readonly itemTags?: (
      sessionId: string,
      observedAt: number
    ) => Promise<{ uid: string; tags: string[] } | null>
  ) {
    this.monitor = new HtmlLibrarySourceMonitor(library)
  }

  start(): () => void {
    const install = (): void => {
      this.unsubscribe?.()
      this.host = getStructuredAgentSessionHost()
      this.unsubscribe = this.host?.subscribeTurnCompletions({
        id: 'html-library',
        emit: (event) => {
          if (event.type === 'completion') {
            this.pending.add(event.completion.sessionId)
            void this.drain()
          }
        }
      })
      this.reconcile()
    }
    this.unwatch = onStructuredAgentSessionHostChanged(install)
    install()
    const schedule = (): void => {
      clearTimeout(this.timer)
      this.timer = setTimeout(() => {
        this.reconcile()
        this.scanDelay = Math.min(this.scanDelay * 2, 300_000)
        schedule()
      }, this.scanDelay)
      this.timer.unref()
    }
    const unsubscribeLibrary = this.library.onChanged(() => {
      this.scanDelay = 60_000
      schedule()
    })
    schedule()
    return () => {
      this.stopped = true
      this.unsubscribe?.()
      this.unwatch?.()
      unsubscribeLibrary()
      clearTimeout(this.timer)
    }
  }

  private reconcile(): void {
    for (const record of this.host?.deps.store.listConversations() ?? []) {
      if (
        record.location.executionHostId === LOCAL_EXECUTION_HOST_ID &&
        !record.location.wslDistro &&
        !isPersonWorkspaceKey(record.location.workspaceId)
      ) {
        this.pending.add(record.sessionId)
      }
    }
    void this.drain()
    void this.scanDirectories().catch(() => {})
    void this.monitor.scan(() => this.stopped).catch(() => {})
  }

  async scanDirectories(): Promise<void> {
    const { directories } = await this.library.list()
    for (const root of directories) {
      if ((await realpath(root).catch(() => null)) !== root) {
        continue
      }
      const files = await readdir(root, { withFileTypes: true }).catch(() => [])
      for (const file of files.filter((f) => f.isFile() && /\.html$/i.test(f.name)).slice(0, 200)) {
        await this.library
          .capture(
            {
              host: LOCAL_EXECUTION_HOST_ID,
              path: join(root, file.name),
              kind: 'directory',
              observedAt: Date.now()
            },
            root
          )
          .catch(() => {})
      }
    }
  }

  private async drain(): Promise<void> {
    if (this.draining || this.stopped) {
      return
    }
    this.draining = true
    try {
      for (const sessionId of this.pending) {
        if (this.stopped) {
          break
        }
        this.pending.delete(sessionId)
        const host = this.host
        const record = host?.deps.store.getConversation(sessionId)
        if (
          !host ||
          !record ||
          record.location.executionHostId !== LOCAL_EXECUTION_HOST_ID ||
          record.location.wslDistro ||
          isPersonWorkspaceKey(record.location.workspaceId)
        ) {
          continue
        }
        try {
          let cursor = await this.library.cursor(sessionId)
          if (!cursor) {
            const { page } = await host.history({ sessionId, direction: 'tail', limit: 1 })
            cursor = { epoch: page.epoch, sequence: 0 }
          }
          const scratch = nativeChatScratchFolderFor(getProfileUserDataPath(), sessionId)
          const attachments = agentSessionAttachmentStoreRoot(getProfileUserDataPath())
          const workspaceRoot = await host.deps
            .resolveWorkspacePath?.(record.location.workspaceId)
            .catch(() => undefined)
          const sessionTags = (record.tags ?? []).filter(
            (tag) => !record.suppressedTags?.some((value) => tagKey(value) === tagKey(tag))
          )
          for (let pageNumber = 0; pageNumber < 20 && !this.stopped; pageNumber++) {
            const result = await host.history(
              { sessionId, direction: 'after', cursor, limit: 100 },
              undefined,
              undefined,
              false
            )
            const page = result.page
            if (!result.ok) {
              cursor = { epoch: page.epoch, sequence: 0 }
              continue
            }
            for (const item of page.items) {
              const linked =
                item.turnScope?.kind === 'turn'
                  ? await this.itemTags?.(sessionId, item.observedAt).catch(() => null)
                  : null
              for (const candidate of htmlCandidates(
                item,
                scratch,
                attachments,
                workspaceRoot ?? record.launchDirectory
              )) {
                await this.library
                  .capture(
                    {
                      host: LOCAL_EXECUTION_HOST_ID,
                      path: candidate.path,
                      kind: candidate.kind,
                      sessionId,
                      workspaceId: workspaceKeyOfRow(record.location.workspaceId),
                      messageId: item.itemId,
                      turnId:
                        item.turnScope?.kind === 'turn' ? item.turnScope.turnItemId : undefined,
                      itemUid: linked?.uid,
                      delivery: item.body.kind === 'message' && item.body.role === 'assistant',
                      botId:
                        item.body.kind === 'message'
                          ? (item.body.itemOwner ?? botItemMailOwner(item.body.from))?.botId
                          : undefined,
                      observedAt: item.observedAt
                    },
                    candidate.root,
                    [...sessionTags, ...(linked?.tags ?? [])]
                  )
                  .catch(() => {})
              }
            }
            cursor = page.window.nextCursor
            await this.library.setCursor(sessionId, cursor)
            if (!page.hasNewer) {
              break
            }
          }
        } catch {
          // A missing or temporarily unavailable saved conversation must not stall other sessions.
        }
      }
    } finally {
      this.draining = false
    }
  }
}
