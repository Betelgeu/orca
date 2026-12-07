import { TagsParams, TagSearchParams } from '../../../../shared/rpc-contract/tags-params'
import {
  matchesTagQuery,
  parseTagQuery,
  parseTagTarget,
  type TagDelta
} from '../../../../shared/tags/tags'
import { getStructuredAgentSessionHost } from '../../../native-chat/agent-session-wire/host/structured-agent-session-registry'
import { getHtmlLibrary } from '../../../html-library/html-library-profile'
import { sessionCallerOf } from '../../orchestration/addressing/orchestration-caller-identity'
import { isAgentRpcCaller } from '../callers/rpc-caller-identity'
import { defineMethod, type RpcContext } from '../core'
import { ownerOnly } from './bots-caller-gates'
import { BOT_ITEM_STATUSES } from '../../../../shared/bots/bot-items'
import { isPersonWorkspaceKey } from '../../../../shared/workspace/identity/person-workspace-key'
import { resolveItem, writerOf } from './bots-items-write-support'
import { itemsAccess } from './bots-items-caller'
import { ownerActor } from './bots-items-owner-person'

async function tags(
  params: { target: string; delta?: TagDelta; expectedVersion?: number },
  context: RpcContext
) {
  const target = parseTagTarget(params.target)
  const sessionId = sessionCallerOf(context.orchestrationCaller)?.sessionId
  const agent = isAgentRpcCaller(context.caller) || !!sessionId
  const source = agent ? 'bot' : 'manual'
  if (agent && !sessionId) {
    throw new Error('An authenticated caller session is required')
  }
  if (target.kind === 'session') {
    const id = target.id === 'here' ? sessionId : target.id
    if (!id || (agent && id !== sessionId)) {
      throw new Error('Session is not the authenticated caller')
    }
    await context.runtime.ensureStructuredAgentSessionHost()
    const store = getStructuredAgentSessionHost()?.deps.store
    const record = store?.getConversation(id)
    if (!store || !record) {
      throw new Error('Unknown session')
    }
    const updated = params.delta
      ? await store.updateRecord(id, { kind: 'tags', delta: params.delta, source })
      : record
    return { tags: updated.tags ?? [] }
  }
  if (target.kind === 'item') {
    const store = context.runtime.botItems.store()
    const record = await resolveItem(store, target.id)
    const access = itemsAccess(context)
    if (
      access.kind === 'people' &&
      (access.accounts === null
        ? record.actsForAccounts !== null
        : !record.actsForAccounts?.some((account) => access.accounts?.includes(account)))
    ) {
      throw new Error('Unknown item')
    }
    const actor = agent ? writerOf({}, context).actor : ownerActor(context)
    if (actor.kind === 'bot' && actor.botId !== record.ownerBotId) {
      throw new Error('Unknown item')
    }
    const updated = params.delta
      ? await store.tags(record.uid, actor, params.delta, params.expectedVersion)
      : record
    if (params.delta && updated.version !== record.version) {
      context.runtime.botItems.changed([updated])
    }
    return { tags: updated.tags ?? [], version: updated.version }
  }
  if (context.pairedDeviceId) {
    throw new Error('HTML library is local only')
  }
  const library = getHtmlLibrary()
  if (agent) {
    const entry = (await library.list()).entries.find((entry) => entry.id === target.id)
    if (
      !entry?.revisions.some((revision) =>
        revision.sources.some((origin) => origin.sessionId === sessionId)
      )
    ) {
      throw new Error('Unknown HTML entry in this session')
    }
  }
  return { tags: await library.tags(target.id, params.delta, source) }
}

export const TAGS_METHOD = defineMethod({
  name: 'bots.tags',
  permission: 'workspace',
  share: 'not-shared',
  params: TagsParams,
  handler: tags
})

export const TAG_SEARCH_METHOD = defineMethod({
  name: 'bots.tags.search',
  permission: 'workspace',
  share: 'not-shared',
  params: TagSearchParams,
  handler: async ({ query }, context) => {
    ownerOnly(context, 'Tag search is available to the owner.')
    const { tags } = parseTagQuery(query)
    if (!tags.length) {
      return { sessions: [], items: [] }
    }
    await context.runtime.ensureStructuredAgentSessionHost().catch(() => undefined)
    const sessions = (getStructuredAgentSessionHost()?.deps.store.listConversations() ?? [])
      .filter((record) => !isPersonWorkspaceKey(record.location.workspaceId))
      .filter((record) =>
        matchesTagQuery(query, record.tags, [record.conversationName, record.launchDirectory])
      )
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, 30)
      .map((record) => ({
        sessionId: record.sessionId,
        workspaceId: record.location.workspaceId,
        title: record.conversationName ?? record.provider,
        tags: record.tags ?? [],
        at: record.updatedAt,
        agent: record.provider
      }))
    const items = context.runtime.bots.enabled()
      ? (
          await Promise.all(
            context.runtime.bots.list().map(async (bot) => {
              const result = await context.runtime.botItems
                .store()
                .list({ botId: bot.id, statuses: BOT_ITEM_STATUSES, tags, limit: 100 })
              return result.items
                .filter((item) => matchesTagQuery(query, item.tags, [item.title, item.description]))
                .map((item) => ({
                  uid: item.uid,
                  botId: bot.id,
                  title: item.title,
                  tags: item.tags ?? [],
                  at: item.lastActivityAt
                }))
            })
          )
        )
          .flat()
          .sort((a, b) => b.at - a.at)
          .slice(0, 30)
      : []
    return { sessions, items }
  }
})
