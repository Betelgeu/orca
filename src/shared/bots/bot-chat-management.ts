import * as z from 'zod'
import { lazyZodSchema } from '../schema/lazy-zod-schema'
import { orderBotChats, type BotChatTreeChat } from './bot-chat-tree'
import { isBotGroupMemberSession } from './bot-group'

export const BOT_CHAT_ICONS = [
  'rocket',
  'wrench',
  'bug',
  'cpu',
  'terminal',
  'database',
  'globe',
  'sparkles',
  'bookmark',
  'layers',
  'flask',
  'shield'
] as const

export type BotChatIcon = (typeof BOT_CHAT_ICONS)[number]
export type BotChatPresentation = { icon?: BotChatIcon; pinned?: boolean }

export const BotChatPresentationSchema = lazyZodSchema(() =>
  z.object({
    icon: z.enum(BOT_CHAT_ICONS).optional().catch(undefined),
    pinned: z.boolean().optional()
  })
)
export const BotChatPresentationEditSchema = lazyZodSchema(() =>
  z
    .object({
      chatId: z.string().min(1),
      icon: z.enum(BOT_CHAT_ICONS).nullable().optional(),
      pinned: z.boolean().optional()
    })
    .strict()
)

export function editBotChatPresentation(
  saved: Record<string, BotChatPresentation> | undefined,
  edit: z.infer<typeof BotChatPresentationEditSchema>
): Record<string, BotChatPresentation> {
  const next = { ...saved }
  const value = { ...(Object.hasOwn(next, edit.chatId) ? next[edit.chatId] : {}) }
  if (edit.icon === null) {
    delete value.icon
  } else if (edit.icon !== undefined) {
    value.icon = edit.icon
  }
  if (edit.pinned === true) {
    value.pinned = true
  } else if (edit.pinned === false) {
    delete value.pinned
  }
  if (!value.icon && !value.pinned) {
    delete next[edit.chatId]
  } else {
    Object.defineProperty(next, edit.chatId, {
      value,
      enumerable: true,
      configurable: true,
      writable: true
    })
  }
  return next
}

export function botChatWithPresentation<T extends BotChatTreeChat>(
  chat: T,
  saved: Record<string, BotChatPresentation> | undefined
): T {
  return { ...chat, ...(saved && Object.hasOwn(saved, chat.chatId) ? saved[chat.chatId] : {}) }
}

export function orderManagedBotChats<T extends BotChatTreeChat>(chats: readonly T[]): T[] {
  const rank = (chat: T): number =>
    chat.origin === 'home' && !chat.closed ? 0 : chat.pinned ? 1 : 2
  return orderBotChats(chats).sort((a, b) => rank(a) - rank(b))
}

export function isUnpinnedBotChat(chat: BotChatTreeChat): boolean {
  return (
    !!chat.chatId &&
    chat.origin !== 'home' &&
    chat.homeOf === undefined &&
    !chat.run &&
    !chat.pinned &&
    !isBotGroupMemberSession(chat.chatId)
  )
}

export function isClearableBotChat(chat: BotChatTreeChat): boolean {
  return (
    isUnpinnedBotChat(chat) &&
    chat.live === 'idle' &&
    chat.runningTotal === 0 &&
    !chat.hasOpenWorker
  )
}

export function botSidebarChatMatchesPinFilter(
  chat: BotChatTreeChat,
  pinnedOnly: boolean
): boolean {
  return !pinnedOnly || chat.origin === 'home' || chat.pinned === true
}
