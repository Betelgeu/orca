import { expect, it } from 'vitest'
import type { HtmlEntry, HtmlSource } from '../../../../../shared/html-library/html-library'
import { galleryCards, preferredSource, type GalleryContext } from './html-library-gallery'
import { artifactHistoryGroups } from './artifact-history-groups'

const source = (sessionId: string, observedAt: number): HtmlSource => ({
  host: 'local',
  workspaceId: 'folder:project',
  sessionId,
  messageId: `message-${observedAt}`,
  kind: 'visual',
  path: `/fixture/report-${observedAt}.html`,
  observedAt
})

function entry(
  id: string,
  title: string,
  sessionId: string,
  updatedAt: number,
  tags: string[]
): HtmlEntry {
  return {
    id,
    updatedAt,
    tags,
    group: '',
    pinned: false,
    favorite: false,
    hidden: false,
    revisions: [
      {
        hash: id,
        normalizedHash: id,
        size: 1,
        title,
        summary: '',
        sources: [source(sessionId, updatedAt)],
        createdAt: updatedAt
      }
    ]
  }
}

it('folds only reports still visible after filtering, without crossing a conversation', () => {
  const entries = [
    entry('a', 'ＲＦＣ  Review', 'chat-a', 1, ['design']),
    entry('b', ' rfc review ', 'chat-a', 2, ['design']),
    entry('c', 'RFC Review', 'chat-a', 3, ['draft']),
    entry('d', 'RFC Review', 'chat-b', 4, ['design'])
  ]
  const context: GalleryContext = {
    scope: 'all',
    workspace: 'folder:project',
    groupSessions: new Set(),
    groupWorkspaces: new Set()
  }
  const folded = galleryCards(entries, context, 'RFC', [])
  expect(folded.map((card) => card.members.map((member) => member.id))).toEqual([
    ['d'],
    ['c', 'b', 'a']
  ])
  const separated = galleryCards(entries, context, 'RFC', [folded[1].foldKey!])
  expect(separated.map((card) => card.entry.id)).toEqual(['d', 'c', 'b', 'a'])
  expect(
    galleryCards(entries, { ...context, scope: 'session', session: 'chat-a' }, '', []).map((card) =>
      card.members.map((member) => member.id)
    )
  ).toEqual([['c', 'b', 'a']])
})

it('chooses an in-scope assistant delivery and not a later file write', () => {
  const revision = entry('a', 'RFC', 'chat-a', 1, []).revisions[0]
  revision.sources.push(
    { ...source('chat-a', 2), delivery: true, kind: 'session' },
    { ...source('chat-a', 3), delivery: false, kind: 'session' },
    source('chat-b', 4)
  )
  expect(
    preferredSource(revision, {
      scope: 'session',
      session: 'chat-a',
      workspace: 'folder:project',
      groupSessions: new Set(),
      groupWorkspaces: new Set()
    }).messageId
  ).toBe('message-2')
})

it('indexes visible artifacts by local calendar day in descending chronological order', () => {
  const date = (month: number, day: number) => new Date(2026, month - 1, day, 12).getTime()
  const entries = [
    entry('old', 'November report', 'chat-a', date(11, 25), []),
    entry('today', 'Today report', 'chat-a', date(12, 18), []),
    entry('yesterday', 'Yesterday report', 'chat-a', date(12, 17), []),
    entry('week', 'Week report', 'chat-a', date(12, 15), []),
    { ...entry('month', 'Month report', 'chat-a', date(12, 2), []), favorite: true },
    { ...entry('hidden', 'Hidden report', 'chat-a', date(12, 18), []), hidden: true }
  ]
  const context: GalleryContext = {
    scope: 'all',
    workspace: 'folder:project',
    groupSessions: new Set(),
    groupWorkspaces: new Set()
  }
  const now = new Date(2026, 11, 18, 13)
  const groups = artifactHistoryGroups(galleryCards(entries, context, 'report', []), now)
  expect(groups.map((group) => [group.bucket, group.cards[0].entry.id])).toEqual([
    ['today', 'today'],
    ['yesterday', 'yesterday'],
    ['week', 'week'],
    ['month', 'month'],
    ['2026-11', 'old']
  ])
  expect(
    artifactHistoryGroups(
      galleryCards(entries, { ...context, scope: 'favorites' }, 'report', []),
      now
    ).map((group) => group.cards[0].entry.id)
  ).toEqual(['month'])
})
