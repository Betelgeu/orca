import { useMemo, useState } from 'react'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import type { AgyHeatmapCell } from '../../../../../shared/antigravity-powertools/agy-powertools-types'

type HeatmapMetric = 'tokens' | 'requests'

function formatCompact(value: number): string {
  if (value >= 1_000_000_000) {
    return `${(value / 1_000_000_000).toFixed(2)}B`
  }
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(2)}M`
  }
  if (value >= 1_000) {
    return `${(value / 1_000).toFixed(1)}k`
  }
  return String(Math.round(value))
}

function levelClass(level: 0 | 1 | 2 | 3 | 4, isFuture: boolean): string {
  if (isFuture) {
    return 'bg-transparent'
  }
  switch (level) {
    case 1:
      return 'agy-heat-1'
    case 2:
      return 'agy-heat-2'
    case 3:
      return 'agy-heat-3'
    case 4:
      return 'agy-heat-4'
    case 0:
      return 'agy-heat-0'
  }
}

function levelForRequests(requests: number, maxRequests: number): 0 | 1 | 2 | 3 | 4 {
  if (requests <= 0 || maxRequests <= 0) {
    return 0
  }
  const ratio = requests / maxRequests
  if (ratio >= 0.75) {
    return 4
  }
  if (ratio >= 0.5) {
    return 3
  }
  if (ratio >= 0.25) {
    return 2
  }
  return 1
}

export function AgyActivityHeatmap({
  cells,
  totalTokens,
  activeDays
}: {
  cells: readonly AgyHeatmapCell[]
  totalTokens: number
  activeDays: number
}): React.JSX.Element {
  const t = useTranslate()
  const [hovered, setHovered] = useState<AgyHeatmapCell | null>(null)
  const [metric, setMetric] = useState<HeatmapMetric>('tokens')
  const locale = useIntlLocale()

  const dayLabels = useMemo(() => {
    const fmt = new Intl.DateTimeFormat(locale, { weekday: 'narrow' })
    // 2026-11-29 is a Sunday.
    return [0, 1, 2, 3, 4, 5, 6].map((d) =>
      d === 1 || d === 3 || d === 5 ? fmt.format(new Date(Date.UTC(2026, 10, 29 + d))) : null
    )
  }, [locale])

  const weeks = useMemo(() => {
    const columns: AgyHeatmapCell[][] = Array.from({ length: 53 }, () => [])
    for (const cell of cells) {
      if (cell.weekIndex >= 0 && cell.weekIndex < 53) {
        columns[cell.weekIndex].push(cell)
      }
    }
    return columns
  }, [cells])

  const maxRequests = useMemo(() => {
    let best = 0
    for (const c of cells) {
      if (c.requests > best) {
        best = c.requests
      }
    }
    return best
  }, [cells])

  const dateMarkers = useMemo(() => {
    const markers = new Map<number, string>()
    const step = 12
    for (let w = 0; w < weeks.length; w += step) {
      const first = weeks[w][0]
      if (first) {
        markers.set(w, first.date.slice(5).replace('-', '/'))
      }
    }
    const last = weeks.at(-1)?.[0]
    if (last) {
      markers.set(weeks.length - 1, last.date.slice(5).replace('-', '/'))
    }
    return markers
  }, [weeks])

  return (
    <div
      data-testid="agy-activity-heatmap"
      className="agy-surface-card rounded-xl border border-border bg-card/75 p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-semibold text-foreground">
            {t('agyPowertools.heatmap.title', '53-Week Activity Heatmap')}
          </h4>
          <p className="text-2xs text-muted-foreground">
            {t(
              'agyPowertools.heatmap.summary',
              '{{days}} active days · {{tokens}} tokens in the past 53 weeks',
              { days: String(activeDays), tokens: formatCompact(totalTokens) }
            )}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-full border border-border bg-muted/50 p-0.5 text-3xs font-medium">
            <button
              type="button"
              onClick={() => setMetric('tokens')}
              className={cn(
                'rounded-full px-2 py-0.5 transition-colors',
                metric === 'tokens'
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {t('agyPowertools.heatmap.metricTokens', 'Tokens')}
            </button>
            <button
              type="button"
              onClick={() => setMetric('requests')}
              className={cn(
                'rounded-full px-2 py-0.5 transition-colors',
                metric === 'requests'
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {t('agyPowertools.heatmap.metricRequests', 'Requests')}
            </button>
          </div>
        </div>
      </div>

      <div className="mt-3 overflow-x-auto pb-1 scrollbar-sleek">
        <div className="inline-flex flex-col gap-1">
          <div className="flex gap-1.5">
            <div className="grid w-4 grid-rows-7 gap-[3px] text-right text-3xs leading-none text-muted-foreground">
              {dayLabels.map((label, idx) => (
                <span key={label ?? `d-${idx}`} className="flex h-2.5 items-center justify-end">
                  {label ?? ''}
                </span>
              ))}
            </div>

            <div className="grid grid-cols-53 gap-[3px]">
              {weeks.map((week, weekIdx) => (
                <div key={week[0]?.date ?? `col-${weekIdx}`} className="grid grid-rows-7 gap-[3px]">
                  {week.map((cell) => {
                    const displayLevel =
                      metric === 'requests'
                        ? levelForRequests(cell.requests, maxRequests)
                        : cell.level
                    const cellLabel = t(
                      'agyPowertools.heatmap.cellAria',
                      '{{date}}: {{requests}} requests, {{tokens}} tokens',
                      {
                        date: cell.date,
                        requests: String(cell.requests),
                        tokens: formatCompact(cell.tokens)
                      }
                    )
                    return (
                      <button
                        key={cell.date}
                        type="button"
                        disabled={cell.isFuture}
                        aria-label={cellLabel}
                        title={cellLabel}
                        onMouseEnter={() => setHovered(cell)}
                        onFocus={() => setHovered(cell)}
                        onMouseLeave={() =>
                          setHovered((prev) => (prev?.date === cell.date ? null : prev))
                        }
                        className={cn(
                          'size-2.5 rounded-[3px] outline-none transition-transform focus-visible:ring-1 focus-visible:ring-ring',
                          !cell.isFuture && 'hover:scale-125',
                          levelClass(displayLevel, cell.isFuture)
                        )}
                      />
                    )
                  })}
                </div>
              ))}
            </div>
          </div>

          <div className="ml-5.5 grid grid-cols-53 gap-[3px] text-3xs tabular-nums text-muted-foreground">
            {weeks.map((week, weekIdx) => (
              <span
                key={week[0]?.date ?? `m-${weekIdx}`}
                className="w-2.5 overflow-visible whitespace-nowrap"
              >
                {dateMarkers.get(weekIdx) ?? ''}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-3xs text-muted-foreground">
        <div className="min-h-4 tabular-nums">
          {hovered ? (
            <span>
              <strong className="font-medium text-foreground">{hovered.date}</strong>:{' '}
              {t('agyPowertools.heatmap.dayDetail', '{{requests}} req · {{tokens}} tok', {
                requests: String(hovered.requests),
                tokens: formatCompact(hovered.tokens)
              })}
            </span>
          ) : (
            <span>{t('agyPowertools.heatmap.hoverHint', 'Hover a day for details')}</span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <span>{t('agyPowertools.heatmap.less', 'Less')}</span>
          {([0, 1, 2, 3, 4] as const).map((level) => (
            <span key={level} className={cn('size-2.5 rounded-[3px]', levelClass(level, false))} />
          ))}
          <span>{t('agyPowertools.heatmap.more', 'More')}</span>
        </div>
      </div>
    </div>
  )
}
