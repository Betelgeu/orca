import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import { SettingsGroup } from '../section-layout/SettingsGroup'
import { SettingsSwitchRow } from '../form-controls/SettingsFormControls'
import {
  DEFAULT_AGY_POWERTOOLS_CONFIG,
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
        title={t('agyPowertools.settings.composerTitle', 'Composer Telemetry')}
        description={t(
          'agyPowertools.settings.composerDesc',
          'Live multi-color context window breakdown and generation throughput sparkline for Antigravity chats. Quota lives in the bottom-left Usage bar.'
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
            'Master switch for native Antigravity telemetry, floating Task HUD, and composer enhancements.'
          )}
          checked={config.enabled}
          onChange={() => setPatch({ enabled: !config.enabled })}
        />
        <SettingsSwitchRow
          label={t('agyPowertools.settings.contextLabel', 'Context breakdown popover')}
          description={t(
            'agyPowertools.settings.contextDesc',
            'Show segmented context window ring next to the composer with system, subagents, skills, rules, tools, messages, and cache split.'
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
      </SettingsGroup>

      <SettingsGroup
        title={t('agyPowertools.settings.hudTitle', 'Floating Task Progress HUD')}
        description={t(
          'agyPowertools.settings.hudDesc',
          'Compact animated floating badge above the composer while active. Hover or click to inspect live steps, 3D particle sphere, 20-dot progress bar, and subagents.'
        )}
      >
        <SettingsSwitchRow
          label={t('agyPowertools.settings.hudEnableLabel', 'Enable floating Task Progress badge')}
          description={t(
            'agyPowertools.settings.hudEnableDesc',
            'Automatically appears above the composer during active steps or tool runs and stays hidden when idle.'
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
      </SettingsGroup>

      <AgyPowertoolsSidebarAndBetaGroups config={config} onPatch={setPatch} />
    </div>
  )
}
