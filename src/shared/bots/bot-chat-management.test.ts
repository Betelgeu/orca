import { expect, it } from 'vitest'
import { makeTestBot } from '../../main/bots/bot.test-fixture'
import { partitionPersistedBots } from '../bot-types'
import { applyBotUpdates, BotUpdate } from '../rpc-contract/bots-params'
import type { BotChatTreeChat } from './bot-chat-tree'
import { botSidebarListedChats } from './bot-sidebar-chat-groups'
import {
  botChatWithPresentation,
  botSidebarChatMatchesPinFilter,
  isClearableBotChat,
  orderManagedBotChats
} from './bot-chat-management'

const chat = (
  chatId: string,
  lastActiveAt: number,
  extra: Partial<BotChatTreeChat> = {}
): BotChatTreeChat => ({
  chatId,
  lastActiveAt,
  title: chatId,
  origin: 'side',
  live: 'idle',
  unread: false,
  closed: false,
  running: [],
  runningTotal: 0,
  finished: [],
  finishedTotal: 0,
  failedTotal: 0,
  ...extra
})

it('merges presentation edits, persists them with the filter, and protects pinned and running chats', () => {
  let bot = makeTestBot({})
  const edit = (updates: unknown) => {
    bot = applyBotUpdates(bot, BotUpdate.parse({ botId: bot.id, updates }).updates)
  }
  edit({ chatPresentationEdit: { chatId: 'pinned', icon: 'cpu' } })
  edit({ chatPresentationEdit: { chatId: 'pinned', pinned: true }, onlyShowPinnedChats: true })
  edit({ chatPresentationEdit: { chatId: 'newer-pin', pinned: true, icon: 'wrench' } })
  bot = partitionPersistedBots(JSON.parse(JSON.stringify([bot])), []).bots[0]!
  expect(bot.chatPresentation).toEqual({
    pinned: { icon: 'cpu', pinned: true },
    'newer-pin': { icon: 'wrench', pinned: true }
  })
  const chats = orderManagedBotChats(
    [
      chat('plain', 10),
      chat('home', 1, { origin: 'home' }),
      chat('pinned', 2),
      chat('newer-pin', 3),
      chat('active', 9, { live: 'replying' }),
      chat('worker', 8, { runningTotal: 1 })
    ].map((entry) => botChatWithPresentation(entry, bot.chatPresentation))
  )
  expect(chats.map((entry) => entry.chatId)).toEqual([
    'home',
    'newer-pin',
    'pinned',
    'active',
    'worker',
    'plain'
  ])
  expect(chats.filter(isClearableBotChat).map((entry) => entry.chatId)).toEqual(['plain'])
  expect(
    chats
      .filter((entry) => botSidebarChatMatchesPinFilter(entry, bot.onlyShowPinnedChats === true))
      .map((entry) => entry.chatId)
  ).toEqual(['home', 'newer-pin', 'pinned'])
  edit({ chatPresentationEdit: { chatId: 'pinned', pinned: false, icon: null } })
  expect(bot.chatPresentation).toEqual({ 'newer-pin': { icon: 'wrench', pinned: true } })
  expect(
    botSidebarListedChats([
      chat('archived-pin', 1, { pinned: true, closed: true }),
      chat('archived', 2, { closed: true })
    ]).map((entry) => entry.chatId)
  ).toEqual(['archived-pin'])
})
