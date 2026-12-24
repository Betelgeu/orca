import { join } from 'node:path'
import { readdir, realpath } from 'node:fs/promises'
import { LOCAL_EXECUTION_HOST_ID } from '../../shared/execution-host/execution-host'
import { isPersonWorkspaceKey } from '../../shared/workspace/identity/person-workspace-key'
import { workspaceKeyOfRow } from '../../shared/workspace/identity/workspace-scope'
import { botItemMailOwner } from '../../shared/bots/bot-item-owner'
import { nativeChatScratchFolderFor } from '../native-chat/conversation-files/native-chat-scratch-folder'
import { agentSessionAttachmentStoreRoot } from '../native-chat/agent-session-attachments/agent-session-attachment-references'
import { getProfileUserDataPath } from '../orca-profiles/profile-storage-paths'
import {
  getStructuredAgentSessionHost,
  onStructuredAgentSessionHostChanged
} from '../native-chat/agent-session-wire/host/structured-agent-session-registry'
import type { StructuredAgentSessionHost } from '../native-chat/agent-session-wire/host/structured-agent-session-host'
import type { HtmlLibraryStore } from './html-library-store'
import { HtmlLibrarySourceMonitor } from './html-library-source-monitor'

import { htmlCandidates, isNoise } from './artifact-candidates'
import { scanWorkspaceDeliverables } from './artifact-workspace-scan'
export { htmlCandidates } from './artifact-candidates'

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

  constructor(private readonly library: HtmlLibraryStore) {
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
      for (const file of files.filter((f) => f.isFile() && !isNoise(f.name)).slice(0, 200)) {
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
          let observedNewItems = false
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
            observedNewItems ||= page.items.length > 0
            for (const item of page.items) {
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
                      sessionName: record.conversationName,
                      workspaceId: workspaceKeyOfRow(record.location.workspaceId),
                      messageId: item.itemId,
                      delivery: item.body.kind === 'message' && item.body.role === 'assistant',
                      botId:
                        item.body.kind === 'message'
                          ? (item.body.itemOwner ?? botItemMailOwner(item.body.from))?.botId
                          : undefined,
                      observedAt: item.observedAt
                    },
                    candidate.root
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
          if (observedNewItems && !this.stopped) {
            const root = workspaceRoot ?? record.launchDirectory
            for (const file of await scanWorkspaceDeliverables(root, record.createdAt)) {
              if (this.stopped) {
                break
              }
              await this.library
                .capture(
                  {
                    host: LOCAL_EXECUTION_HOST_ID,
                    kind: 'directory',
                    workspaceId: workspaceKeyOfRow(record.location.workspaceId),
                    ...file
                  },
                  root
                )
                .catch(() => {})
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
