import { expect } from 'vitest'
import { readAgentSessionRecordStore } from '../runtime/orchestration/addressing/session-lineage/structured-session-lineage'
import { sessionTabPlaceCheck } from '../runtime/orchestration/mailbox/routing/structured-session-mail-address'
import type { Automation } from '../../shared/automations/automation-definition'
import type { Bot } from '../../shared/bot-types'
import type { AgentSessionExecutionLocation } from '../../shared/agent-session/lifecycle/agent-session-record'
import type { OrcaSessionId } from '../../shared/agent-session/identity/orca-session-address'
import { testOrcaSessionId } from '../../shared/agent-session/identity/orca-session-address-test-fixture'
import { LOCAL_EXECUTION_HOST_ID } from '../../shared/execution-host/execution-host'
import { folderWorkspaceKey } from '../../shared/workspace/identity/workspace-scope'
import type { StructuredAgentSessionHost } from '../native-chat/agent-session-wire/host/structured-agent-session-host'
import {
  QUEUED_RIG_CALLER,
  type QueuedMessageTestRig
} from '../native-chat/agent-session-wire/host/testing/structured-agent-session-queued-message-rig.test-fixture'
import {
  HOST_TEST_NOW,
  hostTestAttachParams,
  hostTestOperationId
} from '../native-chat/agent-session-wire/host/testing/structured-agent-session-host-test-data.test-fixture'
import type { OrcaRuntimeService } from '../runtime/orca-runtime'
import { closeFinishedBotChat } from './bot-finished-chat-close'
import type { BotItemsRemote } from './bot-items-ops'
import type { BotItemsStore } from './bot-items-store'

export const HOME = testOrcaSessionId('9a1c4c55-1f7e-4c55-9d43-1b1a8c3c2100')
export const TASK_CHAT = testOrcaSessionId('9a1c4c55-1f7e-4c55-9d43-1b1a8c3c2101')
export const BG_TASK_CHAT = testOrcaSessionId('9a1c4c55-1f7e-4c55-9d43-1b1a8c3c2102')
export const NO_TASK_CHAT = testOrcaSessionId('9a1c4c55-1f7e-4c55-9d43-1b1a8c3c2103')
export const testChatId = (n: number) =>
  testOrcaSessionId(`9a1c4c55-1f7e-4c55-9d43-1b1a8c3c21${String(n).padStart(2, '0')}`)
export const newerChats = (count: number) =>
  Array.from({ length: count }, (_, index) =>
    testOrcaSessionId(`9a1c4c55-1f7e-4c55-9d43-${String(index).padStart(12, '0')}`)
  )
export const HOME_FOLDER_ID = 'fw-bot-2100'
export const MAIL = { kind: 'agent' as const, senders: [], orchestration: null }
export const BOT_ACTOR = { kind: 'bot' as const, botId: 'bot-2100', chatId: TASK_CHAT }

export const makeBot = (chatSessionId: string = HOME): Bot => ({
  id: 'bot-2100',
  name: 'Finish Bot',
  hostId: 'local',
  folder: 'finish-bot',
  folderWorkspaceId: HOME_FOLDER_ID,
  agent: 'codex',
  avatar: null,
  paused: false,
  permissionMode: 'ask',
  notifications: { needsPermission: true, taskComplete: true, couldNotFinish: true },
  members: [],
  slack: null,
  chatSessionId,
  linear: null,
  github: null,
  createdAt: 1,
  updatedAt: 1
})

// oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: narrow test stubs for real host/store invariants.
export const asStub = <T>(stub: unknown) => stub as T
export const asRuntime = (stub: unknown) => asStub<OrcaRuntimeService>(stub)

export const botLoc = (
  workspaceId = folderWorkspaceKey(HOME_FOLDER_ID)
): AgentSessionExecutionLocation => ({
  executionHostId: LOCAL_EXECUTION_HOST_ID,
  wslDistro: null,
  workspaceId,
  workspaceKind: 'folder'
})

export const asyncItemsRemote = (store: BotItemsStore, onItemsRead?: () => void): BotItemsRemote =>
  asStub<BotItemsRemote>({
    chatsHoldingItems: async (botId: string, chatIds: readonly string[]) => {
      const result = store.chatsHoldingItems(botId, chatIds)
      onItemsRead?.()
      return result
    },
    openInChats: async (botId: string, chatIds: readonly string[], limit: number) =>
      store.openInChats(botId, chatIds, limit),
    list: async (query: Parameters<BotItemsStore['list']>[0]) => store.list(query)
  })

export const attachChat = (
  host: StructuredAgentSessionHost,
  sessionId: OrcaSessionId,
  threadId: string,
  location = botLoc()
) =>
  host.attach(
    QUEUED_RIG_CALLER,
    hostTestAttachParams(null, {
      envelope: {
        sessionId,
        clientOperationId: hostTestOperationId(),
        expectedRuntimeFence: null,
        payloadFingerprint: ''
      },
      providerHandle: { kind: 'codex', threadId },
      location
    })
  )

export const makeAuto = (
  id: string,
  botId: string,
  sessionId: string,
  enabled: boolean
): Automation =>
  asStub<Automation>({
    id,
    name: id,
    prompt: 'p',
    enabled,
    createdAt: 1,
    updatedAt: 1,
    bot: { botId, runsIn: 'chat', resultsTo: 'chat', chat: { sessionId } }
  })

// Closes on the rig host's default clock, which also stamps tab reopens.
export const addDoneItem = (
  store: BotItemsStore,
  botId: string,
  chatId: string,
  title = 'Ship PR',
  closedAt = HOST_TEST_NOW
) => {
  const actor = { kind: 'bot' as const, botId, chatId }
  const added = store.add(
    {
      ownerBotId: botId,
      chatId,
      status: 'working',
      source: { kind: 'chat', title },
      title,
      links: []
    },
    actor
  )
  store.close(added.uid, 'done', 'Shipped', actor, undefined, closedAt)
  return added.uid
}

export const addOpenItem = (
  store: BotItemsStore,
  botId: string,
  chatId: string,
  title = 'Still open'
) => {
  const actor = { kind: 'bot' as const, botId, chatId }
  return store.add(
    {
      ownerBotId: botId,
      chatId,
      status: 'working',
      source: { kind: 'chat', title },
      title,
      links: []
    },
    actor
  ).uid
}

export const expectTabPlace = (
  id: OrcaSessionId,
  place: ReturnType<ReturnType<typeof sessionTabPlaceCheck>>
) => expect(sessionTabPlaceCheck(readAgentSessionRecordStore()!)(id)).toBe(place)

export const background = (r: QueuedMessageTestRig, id = TASK_CHAT) =>
  r.host.setSessionTabVisibility(id, false, undefined, { background: true })

export async function expectKeptAfterTask(
  { rig, runtime, bot }: { rig: QueuedMessageTestRig; runtime: OrcaRuntimeService; bot: Bot },
  id = TASK_CHAT
): Promise<void> {
  expect(rig.host.reads.subscriberCount(id)).toBe(0)
  await closeFinishedBotChat(runtime, bot.id, id, 'task')
  expectTabPlace(id, 'tab')
}
