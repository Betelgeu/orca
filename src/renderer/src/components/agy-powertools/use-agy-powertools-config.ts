import { useCallback, useEffect, useMemo, useState } from 'react'
import { installWindowVisibilityInterval } from '@/lib/window-activity/window-visibility-interval'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { appStoreActions } from '@/store/actions'
import { useTranslate } from '@/i18n/use-translate'
import { getProviderUsageErrorMessage } from '../../../../shared/agent-usage/status-copy/usage-error-copy'
import {
  resolveAgyPowertoolsConfig,
  type AgyPowertoolsConfig
} from '../../../../shared/antigravity-powertools/agy-powertools-settings'
import { buildDualRingQuotaSnapshot } from '../../../../shared/antigravity-powertools/agy-quota-math'
import type {
  AgyDualRingQuotaSnapshot,
  AgySessionTelemetrySnapshot
} from '../../../../shared/antigravity-powertools/agy-powertools-types'

export function useAgyPowertoolsConfig(): {
  config: AgyPowertoolsConfig
  updateConfig: (patch: Partial<AgyPowertoolsConfig>) => void
} {
  const raw = useAppStoreKey('settings', (settings) => settings?.agyPowertools)
  const updateSettings = appStoreActions.updateSettings
  const config = useMemo(() => resolveAgyPowertoolsConfig(raw), [raw])
  const updateConfig = useCallback(
    (patch: Partial<AgyPowertoolsConfig>) => {
      void updateSettings({ agyPowertools: { ...config, ...patch } })
    },
    [config, updateSettings]
  )
  return { config, updateConfig }
}

export function useAgyDualRingQuota(): {
  quota: AgyDualRingQuotaSnapshot
  refresh: () => void
} {
  const antigravityLimits = useAppStoreKey('rateLimits', (limits) => limits?.antigravity ?? null)
  const refreshProviderUsage = appStoreActions.refreshProviderUsage
  const t = useTranslate()
  const quota = useMemo(() => {
    const snapshot = buildDualRingQuotaSnapshot(antigravityLimits)
    return antigravityLimits?.error
      ? { ...snapshot, error: getProviderUsageErrorMessage(antigravityLimits, t) }
      : snapshot
  }, [antigravityLimits, t])
  const refresh = useCallback(() => {
    void refreshProviderUsage('antigravity')
  }, [refreshProviderUsage])
  return { quota, refresh }
}

export function useAgySessionTelemetry(options: {
  conversationId?: string | null
  enabled: boolean
  pollIntervalMs?: number
}): AgySessionTelemetrySnapshot | null {
  const { conversationId = null, enabled, pollIntervalMs = 8_000 } = options
  const [reading, setReading] = useState<{
    requestedId: string | null
    snapshot: AgySessionTelemetrySnapshot
  } | null>(null)

  useEffect(() => {
    if (!enabled || !window.api?.agyPowertools) {
      return
    }
    let active = true
    const load = async (): Promise<void> => {
      if (document.hidden) {
        return
      }
      try {
        const next = await window.api.agyPowertools!.getSessionTelemetry(conversationId)
        if (active) {
          setReading({ requestedId: conversationId, snapshot: next })
        }
      } catch {
        // Keep last valid telemetry snapshot when offline or idle.
      }
    }
    void load()
    const stopInterval = installWindowVisibilityInterval({
      run: () => {
        void load()
      },
      intervalMs: pollIntervalMs,
      slowWhileUnfocused: true
    })
    return () => {
      active = false
      stopInterval()
    }
  }, [conversationId, enabled, pollIntervalMs])

  return enabled && reading?.requestedId === conversationId ? reading.snapshot : null
}
