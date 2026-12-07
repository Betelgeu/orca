import { expect, it } from 'vitest'
import { BotItemsStore } from './bot-items-store'

it('filters closed items before paging and preserves metadata-only version and manual tombstones', () => {
  const store = BotItemsStore.open(':memory:')
  try {
    const actor = { kind: 'bot', botId: 'bot', chatId: 'home' } as const
    const add = (title: string) =>
      store.add(
        {
          ownerBotId: actor.botId,
          chatId: actor.chatId,
          source: { kind: 'home', title: null },
          title,
          status: 'working',
          links: []
        },
        actor
      ).uid
    const uid = add('Older')
    const base = store.get(uid)!
    const tagged = store.tags(uid, actor, { operation: 'add', tags: ['架构'] }, base.version)
    expect(tagged.version).toBe(base.version + 1)
    expect(tagged.lastEventId).toBe(base.lastEventId)
    expect(tagged.lastActivityAt).toBe(base.lastActivityAt)
    store.set(uid, { status: 'done' }, actor)
    store.set(add('Newer'), { status: 'done' }, actor)
    const query = { botId: actor.botId, statuses: ['done'] as const, tags: ['架构'], limit: 1 }
    expect(store.list(query).items.map((item) => item.uid)).toEqual([uid])
    store.tags(uid, { kind: 'owner' }, { operation: 'remove', tags: ['架构'] })
    store.tags(uid, actor, { operation: 'add', tags: ['架构'] })
    expect(store.list(query).items).toEqual([])
    expect(store.get(uid)?.suppressedTags).toEqual(['架构'])
    expect(store.get(uid)?.status).toBe('done')
  } finally {
    store.dispose()
  }
})
