import { Gauge } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useTranslate } from '@/i18n/use-translate'
import type { AgyThroughputSummary } from '../../../../shared/antigravity-powertools/agy-powertools-types'

function buildSparklinePoints(
  values: readonly number[],
  width: number,
  height: number,
  pad = 2
): { linePoints: string; areaPoints: string } {
  if (values.length === 0) {
    return { linePoints: '', areaPoints: '' }
  }
  const min = Math.min(...values) * 0.85
  const max = Math.max(...values, min + 1)
  const span = Math.max(1, max - min)
  const innerW = width - pad * 2
  const innerH = height - pad * 2

  const coords = values.map((v, i) => {
    const x = values.length === 1 ? width / 2 : pad + (i / (values.length - 1)) * innerW
    const y = pad + innerH - ((v - min) / span) * innerH
    return [Number(x.toFixed(1)), Number(y.toFixed(1))] as const
  })

  const linePoints = coords.map(([x, y]) => `${x},${y}`).join(' ')
  const firstX = coords[0][0]
  const lastX = coords.at(-1)?.[0] ?? firstX
  const baseY = Number((height - pad).toFixed(1))
  const areaPoints = `${firstX},${baseY} ${linePoints} ${lastX},${baseY}`
  return { linePoints, areaPoints }
}

function formatLatency(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) {
    return '—'
  }
  if (ms >= 1000) {
    return `${(ms / 1000).toFixed(2)}s`
  }
  return `${Math.round(ms)}ms`
}

export function AgyThroughputSparkline({
  summary,
  defaultOpen = false
}: {
  summary: AgyThroughputSummary
  defaultOpen?: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const values = summary.samples.map((s) => s.tps)
  const mini = buildSparklinePoints(values, 44, 16, 2)
  const large = buildSparklinePoints(values, 248, 64, 4)

  return (
    <Popover defaultOpen={defaultOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-testid="agy-composer-throughput-trigger"
          aria-label={t(
            'agyPowertools.throughput.triggerAria',
            'Generation throughput {{tps}} tokens per second',
            { tps: summary.latestTps !== null ? summary.latestTps.toFixed(1) : '—' }
          )}
          onMouseDown={(event) => event.preventDefault()}
          className="inline-flex h-7 items-center gap-1.5 rounded-md px-1.5 text-2xs tabular-nums text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          {values.length >= 2 ? (
            <svg width={44} height={16} viewBox="0 0 44 16" aria-hidden="true" className="shrink-0">
              <polyline
                fill="none"
                stroke="currentColor"
                strokeWidth={1.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                points={mini.linePoints}
                className="text-chart-1"
              />
            </svg>
          ) : (
            <Gauge className="size-3.5 text-chart-1" />
          )}
          <span className="font-medium text-foreground">
            {summary.latestTps !== null
              ? t('agyPowertools.throughput.rateShort', '{{tps}} t/s', {
                  tps: summary.latestTps.toFixed(0)
                })
              : t('agyPowertools.throughput.rateEmpty', '— t/s')}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="end"
        sideOffset={8}
        className="w-72"
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
      >
        <div className="p-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-xs font-semibold text-foreground">
              {t('agyPowertools.throughput.title', 'Recent Throughput')}
            </p>
            <span className="text-2xs tabular-nums text-muted-foreground">
              {t('agyPowertools.throughput.recentTurns', '{{count}} recent turns', {
                count: summary.samples.length
              })}
            </span>
          </div>

          <div className="mt-2.5 rounded-md border border-border bg-muted/30 p-2">
            {values.length >= 2 ? (
              <svg width="100%" height={64} viewBox="0 0 248 64" aria-hidden="true">
                <polygon points={large.areaPoints} className="fill-chart-1/15" />
                <polyline
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.8}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={large.linePoints}
                  className="text-chart-1"
                />
              </svg>
            ) : (
              <div className="flex h-16 items-center justify-center text-2xs text-muted-foreground">
                {t('agyPowertools.throughput.waiting', 'Waiting for streamed generation samples')}
              </div>
            )}
          </div>

          <div className="mt-2.5 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-md border border-border bg-card px-2 py-1.5">
              <p className="text-3xs text-muted-foreground">
                {t('agyPowertools.throughput.latest', 'Latest')}
              </p>
              <p className="text-xs font-semibold tabular-nums text-foreground">
                {summary.latestTps !== null ? summary.latestTps.toFixed(1) : '—'}
              </p>
            </div>
            <div className="rounded-md border border-border bg-card px-2 py-1.5">
              <p className="text-3xs text-muted-foreground">
                {t('agyPowertools.throughput.average', 'Average')}
              </p>
              <p className="text-xs font-semibold tabular-nums text-foreground">
                {summary.avgTps !== null ? summary.avgTps.toFixed(1) : '—'}
              </p>
            </div>
            <div className="rounded-md border border-border bg-card px-2 py-1.5">
              <p className="text-3xs text-muted-foreground">
                {t('agyPowertools.throughput.peak', 'Peak')}
              </p>
              <p className="text-xs font-semibold tabular-nums text-foreground">
                {summary.peakTps !== null ? summary.peakTps.toFixed(1) : '—'}
              </p>
            </div>
          </div>

          <div className="mt-2.5 flex items-center justify-between border-t border-border pt-2 text-2xs text-muted-foreground">
            <span>
              {t('agyPowertools.throughput.ttft', 'TTFT: {{latest}}', {
                latest: formatLatency(summary.latestTtftMs)
              })}
              {summary.p50TtftMs !== null
                ? ` ${t('agyPowertools.throughput.ttftP50', '(P50 {{p50}})', {
                    p50: formatLatency(summary.p50TtftMs)
                  })}`
                : ''}
            </span>
            <span className="tabular-nums">
              {t('agyPowertools.throughput.retries', 'Retries: {{count}}', {
                count: summary.retryCount
              })}
            </span>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}
