import { useEffect, useMemo, useState } from 'react'
import { callBotRpc, forEachBotHost } from '@/lib/bot-hosts'
import { useBots, openBotHomeTab } from '@/lib/bot-catalog'
import { openBotItem } from '@/components/bots/items/bot-item-open'
import { activateAiVaultStructuredSession } from '@/lib/agent-session/open/activate-ai-vault-structured-session'
import { TagChips } from '@/components/ui/tag-chips'
import { MessageSquare, ListChecks } from 'lucide-react'
import type { ExecutionHostId } from '../../../../shared/execution-host/execution-host'
import { parseTagQuery } from '../../../../shared/tags/tags'
import {
  matchPaletteExtraFields,
  type PaletteExtraSource,
  type PaletteExtraResult
} from './palette-extra-results'

type TagSearch = {
  sessions: {
    sessionId: string
    workspaceId: string
    title: string
    tags: string[]
    at: number
    agent: string
  }[]
  items: { uid: string; botId: string; title: string; tags: string[]; at: number }[]
}
type SearchRead = { hostId: ExecutionHostId; matches: TagSearch }

export function useTagPaletteSource(query: string, visible: boolean): PaletteExtraSource | null {
  const bots = useBots()
  const [read, setRead] = useState<{ query: string; rows: SearchRead[] } | null>(null)
  const active = visible && parseTagQuery(query).tags.length > 0
  useEffect(() => {
    if (!active) {
      return
    }
    let live = true
    const timer = setTimeout(() => {
      void forEachBotHost((host) =>
        callBotRpc<TagSearch>(host, 'bots.tags.search', { query })
      ).then((results) => {
        if (live) {
          setRead({
            query,
            rows: results.map(({ host, value }) => ({ hostId: host.hostId, matches: value }))
          })
        }
      })
    }, 150)
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [query, active])
  return useMemo(() => {
    if (!active || read?.query !== query) {
      return null
    }
    const results: PaletteExtraResult[] = []
    const result = ({
      id,
      title,
      tags,
      at,
      onSelect,
      kind
    }: {
      id: string
      title: string
      tags: string[]
      at: number
      onSelect: () => void
      kind: 'session' | 'item'
    }): void => {
      const ranked = matchPaletteExtraFields(
        id,
        [{ id: 'tags', text: tags.map((tag) => `#${tag}`).join(' '), role: 'primary' }],
        query
      )
      results.push({
        id,
        title,
        rank: ranked?.rank ?? null,
        qualityClass: 'exact-intent',
        titleRanges: [],
        order: results.length,
        lastActiveAt: at,
        onSelect,
        leading:
          kind === 'session' ? (
            <MessageSquare className="size-4" />
          ) : (
            <ListChecks className="size-4" />
          ),
        trailing: <TagChips tags={tags} />
      })
    }
    for (const { hostId, matches } of read.rows) {
      for (const session of matches.sessions) {
        result({
          ...session,
          id: `${hostId}:${session.sessionId}`,
          kind: 'session',
          onSelect: () =>
            void activateAiVaultStructuredSession({
              executionHostId: hostId,
              agent: session.agent,
              structuredSession: { sessionId: session.sessionId, workspaceId: session.workspaceId }
            })
        })
      }
      for (const item of matches.items) {
        const bot = bots.find((bot) => bot.hostId === hostId && bot.id === item.botId)
        if (bot) {
          result({
            ...item,
            id: `${hostId}:${item.uid}`,
            kind: 'item',
            onSelect: () => {
              void openBotHomeTab(bot).then((opened) => {
                if (opened) {
                  openBotItem(bot, item.uid)
                }
              })
            }
          })
        }
      }
    }
    return {
      id: 'tags',
      sectionLabel: (t) => t('htmlLibrary.tags', 'Tags'),
      emptyQueryCap: 0,
      typedPlacement: 'before-workspaces',
      leadsOnTie: true,
      results
    }
  }, [read, active, query, bots])
}
