import { useMemo, useState } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import type { AgyHeatmapCell } from '../../../../../shared/antigravity-powertools/agy-powertools-types'

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec'
]
const DAY_LABELS: readonly (string | null)[] = [null, 'Mon', null, 'Wed', null, 'Fri', null]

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

function levelClass(level: AgyHeatmapCell['level'], isFuture: boolean): string {
  if (isFuture) {
    return 'bg-transparent'
  }
  switch (level) {
    case 1:
      return 'bg-chart-2/25'
    case 2:
      return 'bg-chart-2/50'
    case 3:
      return 'bg-chart-2/75'
    case 4:
      return 'bg-chart-2'
    case 0:
      return 'bg-muted-foreground/15'
  }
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

  const weeks = useMemo(() => {
    const columns: AgyHeatmapCell[][] = Array.from({ length: 53 }, () => [])
    for (const cell of cells) {
      if (cell.weekIndex >= 0 && cell.weekIndex < 53) {
        columns[cell.weekIndex].push(cell)
      }
    }
    return columns
  }, [cells])

  const monthMarkers = useMemo(() => {
    const markers = new Map<number, string>()
    let prevMonth = -1
    let lastMarkedWeek = -4
    for (let w = 0; w < weeks.length; w += 1) {
      const first = weeks[w][0]
      if (!first) {
        continue
      }
      const month = Number(first.date.slice(5, 7)) - 1
      if (month !== prevMonth && month >= 0 && month < 12) {
        if (w - lastMarkedWeek >= 3) {
          markers.set(w, MONTH_NAMES[month])
          lastMarkedWeek = w
        }
        prevMonth = month
      }
    }
    return markers
  }, [weeks])

  return (
    <div
      data-testid="agy-activity-heatmap"
      className="rounded-xl border border-border bg-card/60 p-4 shadow-xs"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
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
        <div className="min-h-4 text-2xs tabular-nums text-muted-foreground">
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
      </div>

      <div className="mt-3 overflow-x-auto pb-1 scrollbar-sleek">
        <div className="inline-flex flex-col gap-1">
          <div className="ml-7 grid grid-cols-53 gap-[3px] text-3xs text-muted-foreground">
            {weeks.map((week, weekIdx) => (
              <span
                key={week[0]?.date ?? `w-${weekIdx}`}
                className="w-2.5 overflow-visible whitespace-nowrap"
              >
                {monthMarkers.get(weekIdx) ?? ''}
              </span>
            ))}
          </div>

          <div className="flex gap-1.5">
            <div className="grid w-5 grid-rows-7 gap-[3px] text-right text-3xs leading-none text-muted-foreground">
              {DAY_LABELS.map((label, idx) => (
                <span key={label ?? `d-${idx}`} className="flex h-2.5 items-center justify-end">
                  {label ?? ''}
                </span>
              ))}
            </div>

            <div className="grid grid-cols-53 gap-[3px]">
              {weeks.map((week, weekIdx) => (
                <div key={week[0]?.date ?? `col-${weekIdx}`} className="grid grid-rows-7 gap-[3px]">
                  {week.map((cell) => {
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
                          'size-2.5 rounded-[2px] outline-none transition-transform focus-visible:ring-1 focus-visible:ring-ring',
                          !cell.isFuture && 'hover:scale-125',
                          levelClass(cell.level, cell.isFuture)
                        )}
                      />
                    )
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-2 flex items-center justify-end gap-1.5 text-3xs text-muted-foreground">
        <span>{t('agyPowertools.heatmap.less', 'Less')}</span>
        {([0, 1, 2, 3, 4] as const).map((level) => (
          <span key={level} className={cn('size-2.5 rounded-[2px]', levelClass(level, false))} />
        ))}
        <span>{t('agyPowertools.heatmap.more', 'More')}</span>
      </div>
    </div>
  )
}
