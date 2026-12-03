import { useId } from 'react'
import { Gauge } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useTranslate } from '@/i18n/use-translate'
import type { AgyThroughputSummary } from '../../../../shared/antigravity-powertools/agy-powertools-types'

type Point = { x: number; y: number; value: number; index: number }

function buildSmoothSparkline(
  values: readonly number[],
  width: number,
  height: number,
  padX = 4,
  padY = 6
): { linePath: string; areaPath: string; peakPoint: Point | null; lastPoint: Point | null } {
  if (values.length === 0) {
    return { linePath: '', areaPath: '', peakPoint: null, lastPoint: null }
  }
  const min = Math.min(...values) * 0.82
  const max = Math.max(...values, min + 1)
  const span = Math.max(1, max - min)
  const innerW = width - padX * 2
  const innerH = height - padY * 2

  const pts: Point[] = values.map((value, index) => ({
    x: Number(
      (values.length === 1 ? width / 2 : padX + (index / (values.length - 1)) * innerW).toFixed(1)
    ),
    y: Number((padY + innerH - ((value - min) / span) * innerH).toFixed(1)),
    value,
    index
  }))

  let linePath = `M ${pts[0].x} ${pts[0].y}`
  for (let i = 1; i < pts.length; i += 1) {
    const prev = pts[i - 1]
    const curr = pts[i]
    const cx = Number(((prev.x + curr.x) / 2).toFixed(1))
    linePath += ` C ${cx} ${prev.y}, ${cx} ${curr.y}, ${curr.x} ${curr.y}`
  }

  const lastPoint = pts.at(-1) ?? pts[0]
  const baseY = Number((height - 2).toFixed(1))
  const areaPath = `${linePath} L ${lastPoint.x} ${baseY} L ${pts[0].x} ${baseY} Z`

  let peakPoint = pts[0]
  for (const pt of pts) {
    if (pt.value >= peakPoint.value) {
      peakPoint = pt
    }
  }
  return { linePath, areaPath, peakPoint, lastPoint }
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
  const uid = useId().replace(/:/g, '')
  const strokeGradId = `agy-spark-stroke-${uid}`
  const areaGradId = `agy-spark-area-${uid}`
  const values = summary.samples.map((s) => s.tps)
  const mini = buildSmoothSparkline(values, 40, 14, 2, 2)
  const large = buildSmoothSparkline(values, 252, 68, 6, 8)
  const focusPt = large.peakPoint ?? large.lastPoint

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
          className="inline-flex h-7 items-center gap-1.5 rounded-full border border-border/70 bg-card/70 px-2 text-2xs tabular-nums text-foreground outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
        >
          {values.length >= 2 ? (
            <svg width={40} height={14} viewBox="0 0 40 14" aria-hidden="true" className="shrink-0">
              <defs>
                <linearGradient id={`${strokeGradId}-m`} x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="var(--agy-spark-start)" />
                  <stop offset="55%" stopColor="var(--agy-spark-mid)" />
                  <stop offset="100%" stopColor="var(--agy-spark-end)" />
                </linearGradient>
              </defs>
              <path
                d={mini.linePath}
                fill="none"
                stroke={`url(#${strokeGradId}-m)`}
                strokeWidth={1.6}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          ) : (
            <Gauge className="agy-tone-ok size-3.5" />
          )}
          <span className="font-medium">
            {summary.latestTps !== null
              ? t('agyPowertools.throughput.rateShort', '{{tps}} tok/s', {
                  tps: summary.latestTps.toFixed(1)
                })
              : t('agyPowertools.throughput.rateEmpty', '— tok/s')}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="end"
        sideOffset={8}
        className="w-76"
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

          <div className="mt-2.5 space-y-1 text-xs tabular-nums">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">
                {t('agyPowertools.throughput.average', 'Average')}
              </span>
              <span className="font-medium text-foreground">
                {summary.avgTps !== null
                  ? t('agyPowertools.throughput.rateShort', '{{tps}} tok/s', {
                      tps: summary.avgTps.toFixed(1)
                    })
                  : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">
                {t('agyPowertools.throughput.peak', 'Peak')}
              </span>
              <span className="agy-tone-ok font-semibold">
                {summary.peakTps !== null
                  ? t('agyPowertools.throughput.rateShort', '{{tps}} tok/s', {
                      tps: summary.peakTps.toFixed(1)
                    })
                  : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">
                {t('agyPowertools.throughput.latest', 'Latest')}
              </span>
              <span className="font-medium text-foreground">
                {summary.latestTps !== null
                  ? t('agyPowertools.throughput.rateShort', '{{tps}} tok/s', {
                      tps: summary.latestTps.toFixed(1)
                    })
                  : '—'}
              </span>
            </div>
          </div>

          <div className="agy-sparkline-box mt-2.5 rounded-lg border border-border/80 p-2">
            {values.length >= 2 ? (
              <>
                {focusPt ? (
                  <div className="mb-1 flex items-center justify-between text-3xs tabular-nums">
                    <span className="agy-ctx-messages-text font-semibold">
                      #{focusPt.index + 1}{' '}
                      {t('agyPowertools.throughput.rateShort', '{{tps}} tok/s', {
                        tps: focusPt.value.toFixed(1)
                      })}
                    </span>
                    <span className="text-muted-foreground">
                      {t('agyPowertools.throughput.peakTag', 'Peak turn')}
                    </span>
                  </div>
                ) : null}
                <svg width="100%" height={68} viewBox="0 0 252 68" aria-hidden="true">
                  <defs>
                    <linearGradient id={strokeGradId} x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="var(--agy-spark-start)" />
                      <stop offset="55%" stopColor="var(--agy-spark-mid)" />
                      <stop offset="100%" stopColor="var(--agy-spark-end)" />
                    </linearGradient>
                    <linearGradient id={areaGradId} x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="var(--agy-spark-mid)" stopOpacity="0.28" />
                      <stop offset="100%" stopColor="var(--agy-spark-start)" stopOpacity="0.02" />
                    </linearGradient>
                  </defs>
                  {focusPt ? (
                    <line
                      x1={focusPt.x}
                      y1={4}
                      x2={focusPt.x}
                      y2={66}
                      stroke="var(--agy-spark-mid)"
                      strokeOpacity="0.35"
                      strokeDasharray="2 2"
                    />
                  ) : null}
                  <path d={large.areaPath} fill={`url(#${areaGradId})`} />
                  <path
                    d={large.linePath}
                    fill="none"
                    stroke={`url(#${strokeGradId})`}
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {focusPt ? (
                    <>
                      <circle
                        cx={focusPt.x}
                        cy={focusPt.y}
                        r={5}
                        fill="var(--agy-spark-mid)"
                        fillOpacity="0.22"
                      />
                      <circle
                        cx={focusPt.x}
                        cy={focusPt.y}
                        r={2.8}
                        fill="var(--popover)"
                        stroke="var(--agy-spark-mid)"
                        strokeWidth={1.8}
                      />
                    </>
                  ) : null}
                </svg>
              </>
            ) : (
              <div className="flex h-16 items-center justify-center text-2xs text-muted-foreground">
                {t('agyPowertools.throughput.waiting', 'Waiting for streamed generation samples')}
              </div>
            )}
          </div>

          <div className="mt-2.5 flex items-center justify-between border-t border-border/80 pt-2 text-2xs text-muted-foreground">
            <span className="tabular-nums">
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
