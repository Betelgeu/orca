import type {
  HtmlEntry,
  HtmlRevision,
  HtmlSource
} from '../../../../../shared/html-library/html-library'
import { revisionCategory } from '../../../../../shared/html-library/html-library'

export type Scope = 'session' | 'workspace' | 'all' | 'favorites' | 'hidden'
export type GalleryContext = {
  scope: Scope
  session?: string
  workspace: string | null
  groupSessions: ReadonlySet<string>
  groupWorkspaces: ReadonlySet<string>
}

export const entryTitle = (entry: HtmlEntry): string =>
  entry.title ?? entry.revisions.at(-1)?.suggestedTitle ?? entry.revisions.at(-1)?.title ?? ''

const normalize = (text: string): string =>
  text.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase()

export function inScope(source: HtmlSource, context: GalleryContext): boolean {
  if (context.scope === 'session') {
    return !!context.session && source.sessionId === context.session
  }
  if (context.scope === 'workspace') {
    return (
      source.workspaceId === context.workspace ||
      (!!source.workspaceId && context.groupWorkspaces.has(source.workspaceId)) ||
      (!!source.sessionId && context.groupSessions.has(source.sessionId))
    )
  }
  return true
}

export function deliveryAnchor(source: HtmlSource): boolean {
  return !!source.messageId && (source.delivery === true || source.kind === 'visual')
}

export function preferredSource(revision: HtmlRevision, context: GalleryContext): HtmlSource {
  return [...revision.sources].sort(
    (a, b) =>
      Number(inScope(b, context)) - Number(inScope(a, context)) ||
      Number(deliveryAnchor(b)) - Number(deliveryAnchor(a)) ||
      Number(!!b.sessionId) - Number(!!a.sessionId) ||
      b.observedAt - a.observedAt
  )[0]
}

function matches(entry: HtmlEntry, query: string, context: GalleryContext): boolean {
  if (
    entry.hidden !== (context.scope === 'hidden') ||
    (context.scope === 'favorites' && !entry.favorite)
  ) {
    return false
  }
  const sources = entry.revisions
    .flatMap((revision) => revision.sources)
    .filter((source) => inScope(source, context))
  if (!sources.length) {
    return false
  }
  const words = normalize(query).split(' ')
  const text = normalize(
    [
      entryTitle(entry),
      entry.summary ?? entry.revisions.at(-1)?.suggestedSummary ?? entry.revisions.at(-1)?.summary,
      revisionCategory(entry.revisions.at(-1)!),
      { html: 'HTML', image: 'images 图片', document: 'documents 文档', other: '其他' }[
        revisionCategory(entry.revisions.at(-1)!)
      ],
      entry.revisions.at(-1)?.filename,
      ...sources.flatMap((source) => [
        source.path,
        source.sessionName,
        source.sessionId,
        source.workspaceId,
        source.kind,
        {
          visual: '可视化',
          attachment: '会话附件',
          session: '会话文件',
          manual: '手动导入',
          directory: '关注目录'
        }[source.kind]
      ])
    ].join(' ')
  )
  return words.every((word) => text.includes(word))
}

function foldKey(entry: HtmlEntry, context: GalleryContext): string | undefined {
  const revision = entry.revisions.at(-1)!
  const title = normalize(entryTitle(entry))
  if (!title || /^(?:untitled|report|html|document|无标题|报告)(?:\.html)?$/.test(title)) {
    return undefined
  }
  const visual = revision.sources.filter((source) => source.workspaceId && source.sessionId)
  const keys = new Set(
    entry.revisions
      .flatMap((item) => item.sources)
      .filter((source) => source.workspaceId && source.sessionId)
      .map((source) =>
        JSON.stringify([
          source.host,
          source.workspaceId,
          source.sessionId,
          revisionCategory(revision),
          title
        ])
      )
  )
  // A shared snapshot with several delivery conversations is not a same-conversation group.
  if (keys.size !== 1 || !visual.some((source) => inScope(source, context))) {
    return undefined
  }
  return [...keys][0]
}

export type GalleryCard = {
  entry: HtmlEntry
  members: HtmlEntry[]
  foldKey?: string
  separated?: boolean
}

export function galleryCards(
  entries: HtmlEntry[],
  context: GalleryContext,
  query: string,
  separated: readonly string[]
): GalleryCard[] {
  const filtered = entries.filter((entry) => matches(entry, query, context))
  const groups = new Map<string, HtmlEntry[]>()
  for (const entry of filtered) {
    const key = foldKey(entry, context)
    if (key) {
      const group = groups.get(key) ?? []
      group.push(entry)
      groups.set(key, group)
    }
  }
  const cards: GalleryCard[] = []
  const emitted = new Set<string>()
  for (const entry of filtered) {
    const key = foldKey(entry, context)
    const members = key ? groups.get(key)! : [entry]
    if (!key || members.length === 1) {
      cards.push({ entry, members: [entry] })
    } else if (separated.includes(key)) {
      cards.push({ entry, members: [entry], foldKey: key, separated: true })
    } else if (!emitted.has(key)) {
      emitted.add(key)
      const ordered = members.toSorted((a, b) => b.updatedAt - a.updatedAt)
      cards.push({ entry: ordered[0], members: ordered, foldKey: key })
    }
  }
  return cards.sort(
    (a, b) =>
      Number(b.members.some((entry) => entry.pinned)) -
        Number(a.members.some((entry) => entry.pinned)) || b.entry.updatedAt - a.entry.updatedAt
  )
}
