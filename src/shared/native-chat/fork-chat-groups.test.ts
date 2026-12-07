import { describe, expect, it } from 'vitest'
import { groupForkChats } from './fork-chat-groups'

describe('groupForkChats', () => {
  it('keeps descendants in one root group, and dissolves it when the last fork goes away', () => {
    const root = { id: 'root', parent: null }
    const child = { id: 'child', parent: 'root' }
    const grandchild = { id: 'grandchild', parent: 'child' }
    const unrelated = { id: 'other', parent: null }
    expect(groupForkChats([grandchild, unrelated, root, child])).toEqual([
      { rootId: 'root', members: [root, grandchild, child] },
      { rootId: 'other', members: [unrelated] }
    ])
    expect(groupForkChats([root, unrelated])).toEqual([
      { rootId: 'root', members: [root] },
      { rootId: 'other', members: [unrelated] }
    ])
  })
  it('keeps visible children independent if their parent is absent', () => {
    const a = { id: 'a', parent: 'hidden' }
    const b = { id: 'b', parent: 'hidden' }
    const c = { id: 'c', parent: 'a' }
    expect(groupForkChats([c, b, a])).toEqual([
      { rootId: 'a', members: [a, c] },
      { rootId: 'b', members: [b] }
    ])
  })
})
