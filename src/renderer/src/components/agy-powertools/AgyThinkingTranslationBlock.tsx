import { useCallback, useEffect, useState } from 'react'
import { Languages, Loader2, RefreshCw } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { useAgyPowertoolsConfig } from './use-agy-powertools-config'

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
  const [showOriginal, setShowOriginal] = useState(config.betaThinkingDisplayMode === 'bilingual')

  const runTranslate = useCallback(async (): Promise<void> => {
    const trimmed = markdown.trim()
    if (!trimmed || !window.api?.agyPowertools) {
      return
    }
    setLoading(true)
    setError(null)
    try {
      const result = await window.api.agyPowertools.translateThinking({
        text: trimmed,
        targetLang: config.betaThinkingTargetLang
      })
      if (result.ok) {
        setTranslated(result.translatedText)
      } else {
        setError(result.error ?? t('agyPowertools.thinking.unavailable', 'Translation unavailable'))
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('agyPowertools.thinking.failed', 'Translation failed')
      )
    } finally {
      setLoading(false)
    }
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

  return (
    <div
      data-testid="agy-thinking-translation-block"
      className="mt-2 ml-5.5 rounded-lg border border-border/80 bg-muted/35 p-2.5 text-xs text-chat-foreground"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Languages className="size-3.5 text-chart-1" />
          <span className="font-medium text-foreground">
            {t('agyPowertools.thinking.title', 'Translated thinking')}
          </span>
          <Badge variant="outline">{t('agyPowertools.common.beta', 'Beta')}</Badge>
          <span className="text-3xs text-muted-foreground">{config.betaThinkingTargetLang}</span>
        </div>
        <div className="flex items-center gap-1">
          {config.betaThinkingDisplayMode === 'replace' ? (
            <Button
              type="button"
              variant="ghost-muted"
              size="xs"
              onClick={() => setShowOriginal((v) => !v)}
            >
              {showOriginal
                ? t('agyPowertools.thinking.hideOriginal', 'Hide original')
                : t('agyPowertools.thinking.showOriginal', 'Show original')}
            </Button>
          ) : null}
          <Button
            type="button"
            variant="ghost-muted"
            size="icon-xs"
            aria-label={t('agyPowertools.thinking.retranslate', 'Retranslate thinking')}
            disabled={loading}
            onClick={() => void runTranslate()}
          >
            {loading ? (
              <Loader2 className="size-3 animate-spin" />
            ) : (
              <RefreshCw className="size-3" />
            )}
          </Button>
        </div>
      </div>

      {loading && !translated ? (
        <p className="mt-1.5 flex items-center gap-1.5 text-2xs text-muted-foreground">
          <Loader2 className="size-3 animate-spin" />
          {t('agyPowertools.thinking.loading', 'Translating reasoning block…')}
        </p>
      ) : error ? (
        <p className="mt-1.5 text-2xs text-destructive">{error}</p>
      ) : translated ? (
        <p className="mt-1.5 whitespace-pre-wrap leading-relaxed text-foreground">{translated}</p>
      ) : (
        <p className="mt-1.5 text-2xs text-muted-foreground">
          {t(
            'agyPowertools.thinking.waiting',
            'Waiting for reasoning block to finish before translating.'
          )}
        </p>
      )}

      {showOriginal && config.betaThinkingDisplayMode === 'replace' ? (
        <p
          className={cn(
            'mt-2 border-t border-border/60 pt-2 whitespace-pre-wrap text-2xs text-muted-foreground'
          )}
        >
          {markdown}
        </p>
      ) : null}
    </div>
  )
}
