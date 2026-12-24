import { useCallback, useEffect, useState } from 'react'
import { Languages, Loader2, RefreshCw } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { useAgyPowertoolsConfig } from './use-agy-powertools-config'

type ThinkingViewMode = 'bilingual' | 'translated' | 'original'

type InlineToken = { key: string; text: string; isCode: boolean }

function tokenizeInlineCode(text: string): InlineToken[] {
  const parts = text.split(/(`[^`]+`)/g)
  const tokens: InlineToken[] = []
  let offset = 0
  for (const part of parts) {
    if (!part) {
      continue
    }
    const isCode = part.startsWith('`') && part.endsWith('`') && part.length > 2
    tokens.push({
      key: `${offset}:${part.slice(0, 12)}`,
      text: isCode ? part.slice(1, -1) : part,
      isCode
    })
    offset += part.length
  }
  return tokens
}

function renderInlineCode(text: string): React.ReactNode {
  return tokenizeInlineCode(text).map((token) =>
    token.isCode ? (
      <code
        key={token.key}
        className="rounded border border-chat-inline-code-border bg-chat-inline-code-surface px-1 py-0.5 font-mono text-2xs text-foreground"
      >
        {token.text}
      </code>
    ) : (
      <span key={token.key}>{token.text}</span>
    )
  )
}

async function requestThinkingTranslation(
  text: string,
  targetLang: string,
  unavailableFallback: string,
  failedFallback: string
): Promise<{ translatedText?: string; error?: string }> {
  if (!window.api?.agyPowertools) {
    return {}
  }
  try {
    const result = await window.api.agyPowertools.translateThinking({ text, targetLang })
    return result.ok
      ? { translatedText: result.translatedText }
      : { error: result.error ?? unavailableFallback }
  } catch (err) {
    return { error: err instanceof Error ? err.message : failedFallback }
  }
}

export function AgyThinkingTranslationBlock({
  markdown,
  streaming = false,
  forceEnabled = false,
  initialTranslation
}: {
  markdown: string
  streaming?: boolean
  forceEnabled?: boolean
  initialTranslation?: string
}): React.JSX.Element | null {
  const t = useTranslate()
  const { config } = useAgyPowertoolsConfig()
  const enabled = forceEnabled || (config.enabled && config.betaThinkingTranslation)
  const [translated, setTranslated] = useState<string>(initialTranslation ?? '')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<ThinkingViewMode>(
    config.betaThinkingDisplayMode === 'replace' ? 'translated' : 'bilingual'
  )

  const runTranslate = useCallback(async (): Promise<void> => {
    const trimmed = markdown.trim()
    if (!trimmed || !window.api?.agyPowertools) {
      return
    }
    setLoading(true)
    setError(null)
    const outcome = await requestThinkingTranslation(
      trimmed,
      config.betaThinkingTargetLang,
      t('agyPowertools.thinking.unavailable', 'Translation unavailable'),
      t('agyPowertools.thinking.failed', 'Translation failed')
    )
    if (outcome.translatedText !== undefined) {
      setTranslated(outcome.translatedText)
    } else if (outcome.error) {
      setError(outcome.error)
    }
    setLoading(false)
  }, [config.betaThinkingTargetLang, markdown, t])

  useEffect(() => {
    if (!enabled || streaming || initialTranslation !== undefined) {
      return
    }
    const timer = window.setTimeout(() => {
      void runTranslate()
    }, 300)
    return () => window.clearTimeout(timer)
  }, [enabled, initialTranslation, runTranslate, streaming])

  if (!enabled) {
    return null
  }

  const origParagraphs = markdown
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
  const transParagraphs = translated
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
  const pairCount = Math.max(origParagraphs.length, transParagraphs.length)
  const pairs = Array.from({ length: pairCount }, (_, idx) => ({
    id: `${origParagraphs[idx]?.slice(0, 24) ?? ''}|${transParagraphs[idx]?.slice(0, 24) ?? ''}|${idx}`,
    orig: origParagraphs[idx],
    trans: transParagraphs[idx]
  }))

  return (
    <div
      data-testid="agy-thinking-translation-block"
      className="mt-2 ml-4 border-l-2 border-border/80 pl-3.5 text-xs text-chat-foreground"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setViewMode(viewMode === 'bilingual' ? 'translated' : 'bilingual')}
          className={cn(
            'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-2xs font-medium transition-colors',
            viewMode === 'bilingual'
              ? 'agy-info-pill'
              : 'border-border bg-muted/40 text-muted-foreground hover:text-foreground'
          )}
        >
          <Languages className="size-3" />
          {viewMode === 'bilingual'
            ? t('agyPowertools.thinking.modeBilingual', 'Bilingual')
            : t('agyPowertools.thinking.modeTranslated', 'Translation only')}
        </button>

        <button
          type="button"
          onClick={() => setViewMode(viewMode === 'original' ? 'bilingual' : 'original')}
          className={cn(
            'inline-flex items-center rounded-md border px-2 py-0.5 text-2xs font-medium transition-colors',
            viewMode === 'original'
              ? 'border-foreground/30 bg-accent text-foreground'
              : 'border-border bg-muted/40 text-muted-foreground hover:text-foreground'
          )}
        >
          {t('agyPowertools.thinking.modeOriginal', 'Original only')}
        </button>

        <button
          type="button"
          disabled={loading}
          onClick={() => void runTranslate()}
          className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/40 px-2 py-0.5 text-2xs font-medium text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
        >
          {loading ? <Loader2 className="size-3 animate-spin" /> : <RefreshCw className="size-3" />}
          {t('agyPowertools.thinking.retranslateShort', 'Retranslate')}
        </button>
      </div>

      {loading && !translated ? (
        <p className="mt-2 flex items-center gap-1.5 text-2xs text-muted-foreground">
          <Loader2 className="size-3 animate-spin" />
          {t('agyPowertools.thinking.loading', 'Translating reasoning block…')}
        </p>
      ) : error ? (
        <p className="agy-tone-critical mt-2 text-2xs">{error}</p>
      ) : translated ? (
        <div className="mt-2.5 space-y-2.5">
          {viewMode === 'bilingual' ? (
            pairs.map((pair) => (
              <div key={pair.id} className="space-y-1">
                {pair.orig ? (
                  <p className="leading-relaxed text-muted-foreground">
                    {renderInlineCode(pair.orig)}
                  </p>
                ) : null}
                {pair.trans ? (
                  <p className="leading-relaxed text-foreground">{renderInlineCode(pair.trans)}</p>
                ) : null}
              </div>
            ))
          ) : viewMode === 'original' ? (
            <p className="whitespace-pre-wrap leading-relaxed text-muted-foreground">
              {renderInlineCode(markdown)}
            </p>
          ) : (
            <p className="whitespace-pre-wrap leading-relaxed text-foreground">
              {renderInlineCode(translated)}
            </p>
          )}
        </div>
      ) : (
        <p className="mt-2 text-2xs text-muted-foreground">
          {t(
            'agyPowertools.thinking.waiting',
            'Waiting for reasoning block to finish before translating.'
          )}
        </p>
      )}
    </div>
  )
}
