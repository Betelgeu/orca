import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { useTranslate } from '@/i18n/use-translate'
import { SettingsGroup } from '../section-layout/SettingsGroup'
import { SettingsRow, SettingsSwitchRow } from '../form-controls/SettingsFormControls'
import {
  DEFAULT_AGY_POWERTOOLS_CONFIG,
  isAgyQuotaHaloTone,
  isAgyQuotaWindowPreference,
  type AgyPowertoolsConfig
} from '../../../../../shared/antigravity-powertools/agy-powertools-settings'
import type { AgyWeeklyAnalyticsSnapshot } from '../../../../../shared/antigravity-powertools/agy-powertools-types'
import { useAgyPowertoolsConfig } from '@/components/agy-powertools/use-agy-powertools-config'
import { AgyAnalyticsDashboard } from './AgyAnalyticsDashboard'
import { AgyPowertoolsSidebarAndBetaGroups } from './AgyPowertoolsSidebarAndBetaGroups'

async function fetchWeeklyAnalyticsSafely(params: {
  range: AgyPowertoolsConfig['analyticsRange']
  pricingMode: AgyPowertoolsConfig['pricingMode']
  forceRefresh: boolean
}): Promise<AgyWeeklyAnalyticsSnapshot | null> {
  if (!window.api?.agyPowertools) {
    return null
  }
  try {
    return await window.api.agyPowertools.getWeeklyAnalytics(params)
  } catch {
    return null
  }
}

export function AgyPowertoolsSettingsPane({
  initialAnalyticsOverride
}: {
  initialAnalyticsOverride?: AgyWeeklyAnalyticsSnapshot
} = {}): React.JSX.Element {
  const t = useTranslate()
  const { config, updateConfig } = useAgyPowertoolsConfig()
  const [analytics, setAnalytics] = useState<AgyWeeklyAnalyticsSnapshot | null>(
    initialAnalyticsOverride ?? null
  )
  const [loading, setLoading] = useState(false)

  const loadAnalytics = useCallback(
    async (forceRefresh = false): Promise<void> => {
      if (initialAnalyticsOverride && !forceRefresh) {
        return
      }
      if (!window.api?.agyPowertools) {
        return
      }
      setLoading(true)
      const result = await fetchWeeklyAnalyticsSafely({
        range: config.analyticsRange,
        pricingMode: config.pricingMode,
        forceRefresh
      })
      if (result) {
        setAnalytics(result)
      }
      setLoading(false)
    },
    [config.analyticsRange, config.pricingMode, initialAnalyticsOverride]
  )

  useEffect(() => {
    void loadAnalytics(false)
  }, [loadAnalytics])

  const setPatch = (patch: Partial<AgyPowertoolsConfig>): void => {
    updateConfig(patch)
  }

  return (
    <div data-testid="agy-powertools-settings-pane" className="space-y-8">
      <AgyAnalyticsDashboard
        snapshot={analytics}
        loading={loading}
        range={config.analyticsRange}
        currency={config.currency}
        pricingMode={config.pricingMode}
        onRangeChange={(analyticsRange) => setPatch({ analyticsRange })}
        onCurrencyChange={(currency) => setPatch({ currency })}
        onPricingModeChange={(pricingMode) => setPatch({ pricingMode })}
        onRefresh={() => void loadAnalytics(true)}
      />

      <SettingsGroup
        title={t('agyPowertools.settings.composerTitle', 'Composer Telemetry & Quota')}
        description={t(
          'agyPowertools.settings.composerDesc',
          'Live context window breakdown, generation throughput sparkline, and concentric 5h / weekly quota rings for Antigravity sessions.'
        )}
        action={
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setPatch({ ...DEFAULT_AGY_POWERTOOLS_CONFIG })}
          >
            {t('agyPowertools.settings.resetDefaults', 'Reset defaults')}
          </Button>
        }
      >
        <SettingsSwitchRow
          label={t('agyPowertools.settings.enableLabel', 'Enable AGY Powertools')}
          description={t(
            'agyPowertools.settings.enableDesc',
            'Master switch for native Antigravity telemetry, HUD, and composer enhancements.'
          )}
          checked={config.enabled}
          onChange={() => setPatch({ enabled: !config.enabled })}
        />
        <SettingsSwitchRow
          label={t('agyPowertools.settings.contextLabel', 'Context breakdown popover')}
          description={t(
            'agyPowertools.settings.contextDesc',
            'Show segmented context window ring next to the composer with system, tools, messages, attachments, and cache split.'
          )}
          checked={config.composerContextBreakdown}
          disabled={!config.enabled}
          onChange={() => setPatch({ composerContextBreakdown: !config.composerContextBreakdown })}
        />
        <SettingsSwitchRow
          label={t('agyPowertools.settings.sparklineLabel', 'Recent throughput sparkline')}
          description={t(
            'agyPowertools.settings.sparklineDesc',
            'Display a live tokens/sec sparkline chart and latency stats for recent turns.'
          )}
          checked={config.composerThroughputSparkline}
          disabled={!config.enabled}
          onChange={() =>
            setPatch({ composerThroughputSparkline: !config.composerThroughputSparkline })
          }
        />
        <SettingsSwitchRow
          label={t(
            'agyPowertools.settings.dualRingLabel',
            'Concentric dual-ring 5h & weekly quota'
          )}
          description={t(
            'agyPowertools.settings.dualRingDesc',
            'Display concentric 5-hour rolling and weekly quota rings with reset countdowns and pool breakdown.'
          )}
          checked={config.composerDualRingQuota}
          disabled={!config.enabled}
          onChange={() => setPatch({ composerDualRingQuota: !config.composerDualRingQuota })}
        />
        <SettingsRow
          label={t('agyPowertools.settings.quotaWindowLabel', 'Quota window focus')}
          description={t(
            'agyPowertools.settings.quotaWindowDesc',
            'Choose which quota window drives the composer ring and halo readout.'
          )}
          control={
            <Select
              value={config.composerQuotaWindow}
              disabled={!config.enabled}
              onValueChange={(v) => {
                if (isAgyQuotaWindowPreference(v)) {
                  setPatch({ composerQuotaWindow: v })
                }
              }}
            >
              <SelectTrigger size="sm" className="w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="both">
                  {t('agyPowertools.settings.windowBoth', '5h + Weekly')}
                </SelectItem>
                <SelectItem value="5h">
                  {t('agyPowertools.settings.window5h', '5-hour only')}
                </SelectItem>
                <SelectItem value="weekly">
                  {t('agyPowertools.settings.windowWeekly', 'Weekly only')}
                </SelectItem>
              </SelectContent>
            </Select>
          }
        />
        <SettingsSwitchRow
          label={t('agyPowertools.settings.haloLabel', 'Outer frame remaining-quota halo')}
          description={t(
            'agyPowertools.settings.haloDesc',
            'Optional perimeter halo around the composer frame reflecting remaining Antigravity quota.'
          )}
          checked={config.composerQuotaHalo}
          disabled={!config.enabled}
          onChange={() => setPatch({ composerQuotaHalo: !config.composerQuotaHalo })}
        />
        {config.composerQuotaHalo ? (
          <SettingsRow
            label={t('agyPowertools.settings.haloToneLabel', 'Quota halo style')}
            description={t(
              'agyPowertools.settings.haloToneDesc',
              'Use semantic green/amber/red tones or monochrome frame styling.'
            )}
            control={
              <Select
                value={config.composerQuotaHaloTone}
                disabled={!config.enabled}
                onValueChange={(v) => {
                  if (isAgyQuotaHaloTone(v)) {
                    setPatch({ composerQuotaHaloTone: v })
                  }
                }}
              >
                <SelectTrigger size="sm" className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="semantic">
                    {t('agyPowertools.settings.toneSemantic', 'Semantic')}
                  </SelectItem>
                  <SelectItem value="monochrome">
                    {t('agyPowertools.settings.toneMonochrome', 'Monochrome')}
                  </SelectItem>
                </SelectContent>
              </Select>
            }
          />
        ) : null}
      </SettingsGroup>

      <SettingsGroup
        title={t('agyPowertools.settings.hudTitle', 'Bot Live HUD')}
        description={t(
          'agyPowertools.settings.hudDesc',
          'Real-time step checklist parsing with 3D particle sphere, 20-dot matrix progress bar, quota, and subagent summary.'
        )}
      >
        <SettingsSwitchRow
          label={t('agyPowertools.settings.hudEnableLabel', 'Enable Bot & AGY Live HUD')}
          description={t(
            'agyPowertools.settings.hudEnableDesc',
            'Show live parsed step checklist, quota readout, and subagent activity in Bot panels and AGY chats.'
          )}
          checked={config.botHudEnabled}
          disabled={!config.enabled}
          onChange={() => setPatch({ botHudEnabled: !config.botHudEnabled })}
        />
        <SettingsSwitchRow
          label={t('agyPowertools.settings.sphereLabel', '3D particle sphere')}
          description={t(
            'agyPowertools.settings.sphereDesc',
            'Render a lightweight 3D projected particle sphere reacting to live agent phase.'
          )}
          checked={config.botHudParticleSphere}
          disabled={!config.enabled || !config.botHudEnabled}
          onChange={() => setPatch({ botHudParticleSphere: !config.botHudParticleSphere })}
        />
        <SettingsSwitchRow
          label={t('agyPowertools.settings.pinNarrowLabel', 'Pin HUD in narrow windows')}
          description={t(
            'agyPowertools.settings.pinNarrowDesc',
            'Keep the Live HUD pinned at the top when split panes or narrow windows shrink.'
          )}
          checked={config.botHudPinnedNarrow}
          disabled={!config.enabled || !config.botHudEnabled}
          onChange={() => setPatch({ botHudPinnedNarrow: !config.botHudPinnedNarrow })}
        />
      </SettingsGroup>

      <AgyPowertoolsSidebarAndBetaGroups config={config} onPatch={setPatch} />
    </div>
  )
}
