import { useMemo } from 'react'
import { useAppStore } from '../../store'
import { useUsageObservation } from '../../store/slices/usage/use-usage-observation'
import { usageFailureMessage } from './usage-failure-message'
import { buildUsageOverview } from './usage-overview-model'
import type { UsageOverviewModel, UsageProviderId } from './usage-overview-types'
import { useTranslate } from '@/i18n/use-translate'

export type UsageOverviewState = {
  overview: UsageOverviewModel
  failureGroups: Map<string, string[]>
  knownProviders: Record<UsageProviderId, boolean>
  allProvidersKnown: boolean
  canRefresh: boolean
  handleRefresh: () => void
  handleEnableProvider: (id: UsageProviderId) => void
}

export function useUsageOverviewState(): UsageOverviewState {
  const t = useTranslate()
  const claudeFailure = useAppStore((state) => state.claudeUsageFailure)
  const claudeScanState = useAppStore((state) => state.claudeUsageScanState)
  const claudeSummary = useAppStore((state) => state.claudeUsageSummary)
  const claudeDaily = useAppStore((state) => state.claudeUsageDaily)
  const codexFailure = useAppStore((state) => state.codexUsageFailure)
  const codexScanState = useAppStore((state) => state.codexUsageScanState)
  const codexSummary = useAppStore((state) => state.codexUsageSummary)
  const codexDaily = useAppStore((state) => state.codexUsageDaily)
  const openCodeFailure = useAppStore((state) => state.openCodeUsageFailure)
  const openCodeScanState = useAppStore((state) => state.openCodeUsageScanState)
  const openCodeSummary = useAppStore((state) => state.openCodeUsageSummary)
  const openCodeDaily = useAppStore((state) => state.openCodeUsageDaily)
  const museFailure = useAppStore((state) => state.museUsageFailure)
  const museScanState = useAppStore((state) => state.museUsageScanState)
  const museSummary = useAppStore((state) => state.museUsageSummary)
  const museDaily = useAppStore((state) => state.museUsageDaily)
  const antigravityFailure = useAppStore((state) => state.antigravityUsageFailure)
  const antigravityScanState = useAppStore((state) => state.antigravityUsageScanState)
  const antigravitySummary = useAppStore((state) => state.antigravityUsageSummary)
  const antigravityDaily = useAppStore((state) => state.antigravityUsageDaily)
  const cursorFailure = useAppStore((state) => state.cursorUsageFailure)
  const cursorScanState = useAppStore((state) => state.cursorUsageScanState)
  const cursorSummary = useAppStore((state) => state.cursorUsageSummary)
  const cursorDaily = useAppStore((state) => state.cursorUsageDaily)

  const observeClaudeUsage = useAppStore((state) => state.observeClaudeUsage)
  const observeCodexUsage = useAppStore((state) => state.observeCodexUsage)
  const observeOpenCodeUsage = useAppStore((state) => state.observeOpenCodeUsage)
  const observeMuseUsage = useAppStore((state) => state.observeMuseUsage)
  const observeAntigravityUsage = useAppStore((state) => state.observeAntigravityUsage)
  const observeCursorUsage = useAppStore((state) => state.observeCursorUsage)

  const refreshClaudeUsage = useAppStore((state) => state.refreshClaudeUsage)
  const refreshCodexUsage = useAppStore((state) => state.refreshCodexUsage)
  const refreshOpenCodeUsage = useAppStore((state) => state.refreshOpenCodeUsage)
  const refreshMuseUsage = useAppStore((state) => state.refreshMuseUsage)
  const refreshAntigravityUsage = useAppStore((state) => state.refreshAntigravityUsage)
  const refreshCursorUsage = useAppStore((state) => state.refreshCursorUsage)

  const enableClaudeUsage = useAppStore((state) => state.enableClaudeUsage)
  const enableCodexUsage = useAppStore((state) => state.enableCodexUsage)
  const enableOpenCodeUsage = useAppStore((state) => state.enableOpenCodeUsage)
  const enableMuseUsage = useAppStore((state) => state.enableMuseUsage)
  const enableAntigravityUsage = useAppStore((state) => state.enableAntigravityUsage)
  const enableCursorUsage = useAppStore((state) => state.enableCursorUsage)
  const recordFeatureInteraction = useAppStore((state) => state.recordFeatureInteraction)

  useUsageObservation(observeClaudeUsage)
  useUsageObservation(observeCodexUsage)
  useUsageObservation(observeOpenCodeUsage)
  useUsageObservation(observeMuseUsage)
  useUsageObservation(observeAntigravityUsage)
  useUsageObservation(observeCursorUsage)

  const overview = useMemo(
    () =>
      buildUsageOverview(
        {
          claude: { scanState: claudeScanState, summary: claudeSummary, daily: claudeDaily },
          codex: { scanState: codexScanState, summary: codexSummary, daily: codexDaily },
          opencode: {
            scanState: openCodeScanState,
            summary: openCodeSummary,
            daily: openCodeDaily
          },
          muse: { scanState: museScanState, summary: museSummary, daily: museDaily },
          antigravity: {
            scanState: antigravityScanState,
            summary: antigravitySummary,
            daily: antigravityDaily
          },
          cursor: { scanState: cursorScanState, summary: cursorSummary, daily: cursorDaily }
        },
        t
      ),
    [
      antigravityDaily,
      antigravityScanState,
      antigravitySummary,
      claudeDaily,
      claudeScanState,
      claudeSummary,
      codexDaily,
      codexScanState,
      codexSummary,
      cursorDaily,
      cursorScanState,
      cursorSummary,
      museDaily,
      museScanState,
      museSummary,
      openCodeDaily,
      openCodeScanState,
      openCodeSummary,
      t
    ]
  )

  const failures = [
    { name: 'Claude', message: usageFailureMessage(claudeFailure, t) },
    { name: 'Codex', message: usageFailureMessage(codexFailure, t) },
    { name: 'OpenCode', message: usageFailureMessage(openCodeFailure, t) },
    { name: 'Muse', message: usageFailureMessage(museFailure, t) },
    { name: 'Antigravity', message: usageFailureMessage(antigravityFailure, t) },
    { name: 'Cursor', message: usageFailureMessage(cursorFailure, t) }
  ]
  const failureGroups = new Map<string, string[]>()
  for (const { name, message } of failures) {
    if (message) {
      failureGroups.set(message, [...(failureGroups.get(message) ?? []), name])
    }
  }

  const knownProviders: Record<UsageProviderId, boolean> = {
    claude: Boolean(claudeScanState),
    codex: Boolean(codexScanState),
    opencode: Boolean(openCodeScanState),
    muse: Boolean(museScanState),
    antigravity: Boolean(antigravityScanState),
    cursor: Boolean(cursorScanState)
  }
  const allProvidersKnown = Object.values(knownProviders).every(Boolean)
  const canRefresh =
    overview.hasAnyEnabledProvider ||
    failureGroups.size > 0 ||
    Object.values(knownProviders).some((known) => !known)

  const handleRefresh = (): void => {
    void Promise.all([
      claudeScanState?.enabled || claudeFailure || !claudeScanState
        ? refreshClaudeUsage()
        : Promise.resolve(),
      codexScanState?.enabled || codexFailure || !codexScanState
        ? refreshCodexUsage()
        : Promise.resolve(),
      openCodeScanState?.enabled || openCodeFailure || !openCodeScanState
        ? refreshOpenCodeUsage()
        : Promise.resolve(),
      museScanState?.enabled || museFailure || !museScanState
        ? refreshMuseUsage()
        : Promise.resolve(),
      antigravityScanState?.enabled || antigravityFailure || !antigravityScanState
        ? refreshAntigravityUsage()
        : Promise.resolve(),
      cursorScanState?.enabled || cursorFailure || !cursorScanState
        ? refreshCursorUsage()
        : Promise.resolve()
    ])
  }

  const handleEnableProvider = (id: UsageProviderId): void => {
    recordFeatureInteraction('usage-tracking')
    switch (id) {
      case 'claude':
        void enableClaudeUsage()
        break
      case 'codex':
        void enableCodexUsage()
        break
      case 'opencode':
        void enableOpenCodeUsage()
        break
      case 'muse':
        void enableMuseUsage()
        break
      case 'antigravity':
        void enableAntigravityUsage()
        break
      case 'cursor':
        void enableCursorUsage()
        break
    }
  }

  return {
    overview,
    failureGroups,
    knownProviders,
    allProvidersKnown,
    canRefresh,
    handleRefresh,
    handleEnableProvider
  }
}
