import type { CSSProperties } from 'react'
import { SlidersHorizontal, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { appStoreActions } from '@/store/actions'
import { ACCOUNTS_AGY_POWERTOOLS_SECTION_ID } from '@/components/settings/accounts/accounts-sub-pages'
import { AgyDualRingSvg } from './AgyDualRingQuota'
import {
  useAgyDualRingQuota,
  useAgyPowertoolsConfig,
  useAgySessionTelemetry
} from './use-agy-powertools-config'

type BeamStyle = CSSProperties & { '--agy-beam-duration'?: string }

export function AgySidebarStatusStrip({
  isWorkingOverride,
  isWaitingOverride,
  onOpenSettingsOverride
}: {
  isWorkingOverride?: boolean
  isWaitingOverride?: boolean
  onOpenSettingsOverride?: () => void
} = {}): React.JSX.Element | null {
  const t = useTranslate()
  const { config, updateConfig } = useAgyPowertoolsConfig()
  const { quota } = useAgyDualRingQuota()
  const openSettingsTarget = appStoreActions.openSettingsTarget
  const telemetry = useAgySessionTelemetry({
    enabled: config.enabled && config.sidebarPowertoolsCard && isWorkingOverride === undefined
  })
  const isWaiting =
    isWaitingOverride !== undefined ? isWaitingOverride : telemetry?.phase === 'waiting'
  const hasWorkingAgent =
    isWorkingOverride !== undefined
      ? isWorkingOverride
      : telemetry !== null && telemetry.phase !== 'idle' && telemetry.phase !== 'error'

  if (!config.enabled || !config.sidebarPowertoolsCard) {
    return null
  }

  const showSweep = config.workingInputGlow && (hasWorkingAgent || isWaiting)
  const durationSec = Number((2.8 * (100 / Math.max(25, config.workingInputGlowSpeed))).toFixed(2))
  const sweepStyle: BeamStyle = { '--agy-beam-duration': `${durationSec}s` }

  return (
    <div
      data-testid="agy-sidebar-powertools-strip"
      data-working-glow={showSweep ? 'active' : 'off'}
      className="agy-surface-card relative mx-2 mb-1.5 overflow-hidden rounded-xl border border-worktree-sidebar-border bg-card/85 px-2.5 py-2"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <AgyDualRingSvg
            fiveHourPercent={quota.fiveHourRemainingPercent}
            weeklyPercent={quota.weeklyRemainingPercent}
            fiveHourTone={quota.fiveHourTone}
            weeklyTone={quota.weeklyTone}
            size={18}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-2xs font-semibold text-foreground">
                {t('agyPowertools.brand', 'AGY Powertools')}
              </span>
              {isWaiting ? (
                <span className="agy-pill-warn shrink-0 rounded-full px-1.5 py-0.5 text-3xs font-medium leading-none">
                  {t('agyPowertools.sidebar.waitingPill', 'Confirm')}
                </span>
              ) : hasWorkingAgent ? (
                <span className="agy-info-pill shrink-0 rounded-full px-1.5 py-0.5 text-3xs font-medium leading-none">
                  {t('agyPowertools.sidebar.runningPill', 'Running')}
                </span>
              ) : null}
            </div>
            <p className="mt-0.5 truncate text-3xs tabular-nums text-muted-foreground">
              {t('agyPowertools.sidebar.quotaSummary', '5h {{fiveH}}% · Wk {{weekly}}%', {
                fiveH:
                  quota.fiveHourRemainingPercent !== null
                    ? String(quota.fiveHourRemainingPercent)
                    : '—',
                weekly:
                  quota.weeklyRemainingPercent !== null ? String(quota.weeklyRemainingPercent) : '—'
              })}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          <Button
            type="button"
            variant={config.workingInputGlow ? 'secondary' : 'ghost-muted'}
            size="icon-xs"
            data-testid="agy-sidebar-glow-toggle"
            aria-label={
              config.workingInputGlow
                ? t('agyPowertools.sidebar.disableGlow', 'Disable working input glow')
                : t('agyPowertools.sidebar.enableGlow', 'Enable working input glow')
            }
            aria-pressed={config.workingInputGlow}
            onClick={() => updateConfig({ workingInputGlow: !config.workingInputGlow })}
          >
            <Sparkles
              className={cn(
                'size-3.5',
                config.workingInputGlow ? 'agy-ctx-messages-text' : 'text-muted-foreground'
              )}
            />
          </Button>
          <Button
            type="button"
            variant="ghost-muted"
            size="icon-xs"
            data-testid="agy-sidebar-open-config"
            aria-label={t('agyPowertools.sidebar.openConfig', 'Open AGY Powertools config')}
            onClick={() => {
              if (onOpenSettingsOverride) {
                onOpenSettingsOverride()
                return
              }
              openSettingsTarget({
                pane: 'accounts',
                repoId: null,
                sectionId: ACCOUNTS_AGY_POWERTOOLS_SECTION_ID
              })
            }}
          >
            <SlidersHorizontal className="size-3.5" />
          </Button>
        </div>
      </div>
      {showSweep ? (
        <div
          aria-hidden="true"
          data-testid="agy-sidebar-glow-sweep"
          data-state={isWaiting ? 'waiting' : 'running'}
          style={sweepStyle}
          className="agy-sidebar-glow-sweep"
        />
      ) : null}
    </div>
  )
}
