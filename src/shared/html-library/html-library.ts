import type { TagDelta, TagMetadata } from '../tags/tags'

export type HtmlSourceKind = 'visual' | 'attachment' | 'session' | 'manual' | 'directory'

export type HtmlSource = {
  host: string
  path: string
  kind: HtmlSourceKind
  workspaceId?: string
  sessionId?: string
  messageId?: string
  turnId?: string
  itemUid?: string
  delivery?: boolean
  botId?: string
  observedAt: number
}

export type HtmlRevision = {
  hash: string
  normalizedHash: string
  size: number
  title: string
  summary: string
  suggestedTitle?: string
  suggestedSummary?: string
  suggestedTags?: string[]
  sources: HtmlSource[]
  createdAt: number
}

export type HtmlEntry = TagMetadata & {
  id: string
  revisions: HtmlRevision[]
  title?: string
  summary?: string
  tags: string[]
  tagsEdited?: boolean
  group: string
  pinned: boolean
  favorite: boolean
  hidden: boolean
  updatedAt: number
}

export type HtmlMergeSuggestion = {
  first: string
  second: string
  reason: 'normalized' | 'similar'
}

export type HtmlLibrarySnapshot = {
  entries: HtmlEntry[]
  suggestions: HtmlMergeSuggestion[]
  directories: string[]
  autoOrganize?: boolean
  organizing?: boolean
}

export type HtmlMetadata = Pick<
  HtmlEntry,
  'title' | 'summary' | 'group' | 'pinned' | 'favorite' | 'hidden'
>

export type HtmlLibraryAction =
  | { kind: 'tags'; id: string; delta: TagDelta }
  | { kind: 'update'; id: string; metadata: Partial<HtmlMetadata> }
  | {
      kind: 'updateMany'
      ids: string[]
      metadata: Partial<Pick<HtmlMetadata, 'pinned' | 'favorite' | 'hidden'>>
    }
  | { kind: 'merge'; first: string; second: string }
  | { kind: 'split'; id: string; hash: string }
  | { kind: 'ignore'; first: string; second: string }
  | { kind: 'removeDirectory'; path: string }
  | { kind: 'autoOrganize'; enabled: boolean }
  | { kind: 'undo' }

export type HtmlLibraryContext = Pick<HtmlSource, 'workspaceId' | 'sessionId'>
export type HtmlThumbnailTheme = 'light' | 'dark'

export function htmlLibrarySnapshotPath(hash: string): string {
  return `/.orca-html-library/${hash}.html`
}

export function htmlLibrarySnapshotHash(path: string): string | undefined {
  return /^\/\.orca-html-library\/([0-9a-f]{64})\.html$/.exec(path)?.[1]
}

export type HtmlLibraryApi = {
  list: () => Promise<HtmlLibrarySnapshot>
  import: (context: HtmlLibraryContext, paths?: string[]) => Promise<HtmlLibrarySnapshot>
  addDirectory: () => Promise<HtmlLibrarySnapshot>
  action: (action: HtmlLibraryAction) => Promise<HtmlLibrarySnapshot>
  read: (hash: string) => Promise<{ html: string; path: string; revision: string }>
  download: (entryId: string, hash?: string) => Promise<boolean>
  readThumbnail: (hash: string, theme?: HtmlThumbnailTheme) => Promise<string | null>
  onChanged: (listener: () => void) => () => void
  openSource: (id: string, hash: string, sourceIndex?: number) => Promise<void>
  openExternal: (hash: string) => Promise<void>
  organize: () => Promise<HtmlLibrarySnapshot>
}
