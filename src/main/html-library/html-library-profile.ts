import { join } from 'node:path'
import { HtmlLibraryStore } from './html-library-store'
import { LOCAL_EXECUTION_HOST_ID } from '../../shared/execution-host/execution-host'
import { nativeChatAttachmentPaths } from '../../shared/native-chat/attachments/native-chat-text-attachment-references'
import { parseAgentSessionAttachmentStorePath } from '../native-chat/agent-session-attachments/agent-session-attachment-references'
import type { HtmlSource } from '../../shared/html-library/html-library'

let library: HtmlLibraryStore | undefined

export function initializeHtmlLibrary(profileDirectory: string): void {
  library ??= new HtmlLibraryStore(join(profileDirectory, 'html-library'))
}

export function getHtmlLibrary(): HtmlLibraryStore {
  if (!library) {
    throw new Error('HTML library profile is not initialized')
  }
  return library
}

export async function captureCommittedBotArtifacts(
  root: string | undefined,
  text: string,
  images: readonly { path: string }[],
  context: Pick<HtmlSource, 'workspaceId' | 'sessionId' | 'sessionName' | 'botId'>
): Promise<void> {
  if (!library || !root) {
    return
  }
  for (const path of new Set([
    ...nativeChatAttachmentPaths(text),
    ...images.map((image) => image.path)
  ])) {
    if (parseAgentSessionAttachmentStorePath(root, path)) {
      await library
        .capture(
          {
            ...context,
            host: LOCAL_EXECUTION_HOST_ID,
            path,
            kind: 'attachment',
            observedAt: Date.now()
          },
          root
        )
        .catch(() => {})
    }
  }
}
