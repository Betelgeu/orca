import { useEffect, useMemo, useState } from 'react'
import { deriveHeuristicNextIntent } from '../../../../shared/antigravity-powertools/agy-markdown-masking'
import type { AgyIntentPredictionTurn } from '../../../../shared/antigravity-powertools/agy-powertools-types'
import type { NativeChatMessage } from '../../../../shared/native-chat/native-chat-types'
import { useAgyPowertoolsConfig } from './use-agy-powertools-config'

const INTENT_DEBOUNCE_MS = 280

export function useAgyIntentTurns(
  messages?: readonly NativeChatMessage[]
): readonly AgyIntentPredictionTurn[] {
  return useMemo(() => {
    if (!messages || messages.length === 0) {
      return []
    }
    const turns: AgyIntentPredictionTurn[] = []
    for (const msg of messages.slice(-8)) {
      if (msg.role !== 'user' && msg.role !== 'assistant') {
        continue
      }
      const text = msg.blocks
        .map((block) => ('text' in block && typeof block.text === 'string' ? block.text : ''))
        .join(' ')
        .trim()
      if (!text) {
        continue
      }
      turns.push({ role: msg.role, text: text.slice(0, 400) })
    }
    return turns.slice(-4)
  }, [messages])
}

export function resolveAgyComposerPromptSuggestion(
  fieldOverrides: Record<string, unknown>,
  suppressed: boolean,
  suggestion: string | undefined
): string | undefined {
  if (typeof fieldOverrides.promptSuggestion === 'string') {
    return fieldOverrides.promptSuggestion
  }
  return suppressed ? undefined : suggestion
}

export function useAgyFieldIntent(
  agent: string | undefined,
  conversationId: string,
  draft: string,
  isWorking: boolean,
  disabled: boolean,
  suppressed: boolean
): { suggestion: string | undefined; dismiss: () => void } {
  const result = useAgyIntentPrediction({
    agent,
    conversationId,
    draft,
    isWorking,
    disabled: disabled || suppressed,
    turns: []
  })
  return suppressed ? { suggestion: undefined, dismiss: result.dismiss } : result
}

export function useAgyIntentPrediction(params: {
  agent?: string
  conversationId: string
  draft: string
  isWorking: boolean
  disabled: boolean
  turns: readonly AgyIntentPredictionTurn[]
}): {
  suggestion: string | undefined
  dismiss: () => void
} {
  const { config } = useAgyPowertoolsConfig()
  const active =
    config.enabled &&
    config.betaInputIntentPrediction &&
    params.agent === 'antigravity' &&
    !params.isWorking &&
    !params.disabled &&
    params.draft.length <= 48

  const [suggestion, setSuggestion] = useState<string>('')
  const [dismissedForKey, setDismissedForKey] = useState<string>('')
  const lastTurnSig = params.turns.at(-1)?.text.slice(0, 80) ?? ''
  const requestKey = `${params.conversationId}:${params.draft}:${lastTurnSig}`

  useEffect(() => {
    if (!active) {
      setSuggestion('')
      return
    }
    if (dismissedForKey === requestKey) {
      setSuggestion('')
      return
    }

    let cancelled = false
    const timer = window.setTimeout(async () => {
      try {
        const api = window.api?.agyPowertools
        if (api) {
          const result = await api.predictIntent({
            conversationId: params.conversationId,
            turns: params.turns.slice(-4),
            currentDraft: params.draft,
            language: config.betaThinkingTargetLang
          })
          if (!cancelled) {
            setSuggestion(result.ok ? result.suggestion : '')
          }
          return
        }
        const local = deriveHeuristicNextIntent(
          params.turns.slice(-4),
          params.draft,
          config.betaThinkingTargetLang
        )
        if (!cancelled) {
          setSuggestion(local)
        }
      } catch {
        if (!cancelled) {
          setSuggestion('')
        }
      }
    }, INTENT_DEBOUNCE_MS)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [
    active,
    config.betaThinkingTargetLang,
    dismissedForKey,
    params.conversationId,
    params.draft,
    params.turns,
    requestKey
  ])

  const effectiveSuggestion =
    active && suggestion.length > 0 && dismissedForKey !== requestKey ? suggestion : undefined

  return {
    suggestion: effectiveSuggestion,
    dismiss: () => {
      setDismissedForKey(requestKey)
      setSuggestion('')
    }
  }
}
