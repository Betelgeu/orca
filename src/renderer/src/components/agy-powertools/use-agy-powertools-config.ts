import { useCallback, useEffect, useMemo, useState } from 'react'
import { installWindowVisibilityInterval } from '@/lib/window-activity/window-visibility-interval'
import { useAppStore } from '@/store'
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
  const raw = useAppStore((s) => s.settings?.agyPowertools)
  const updateSettings = useAppStore((s) => s.updateSettings)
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
  const antigravityLimits = useAppStore((s) => s.rateLimits?.antigravity ?? null)
  const refreshRateLimits = useAppStore((s) => s.refreshRateLimits)
  const quota = useMemo(() => buildDualRingQuotaSnapshot(antigravityLimits), [antigravityLimits])
  const refresh = useCallback(() => {
    void refreshRateLimits()
  }, [refreshRateLimits])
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
