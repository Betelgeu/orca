import { useMemo } from 'react'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { useUsageObservation } from '../../store/slices/usage/use-usage-observation'
import { usageFailureMessage } from './usage-failure-message'
import { buildUsageOverview } from './usage-overview-model'
import type { UsageOverviewModel, UsageProviderId } from './usage-overview-types'
import { useTranslate } from '@/i18n/use-translate'
import { appStoreActions } from '@/store/actions'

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
  const claudeSummary = useAppStoreKey('claudeUsageSummary')
  const claudeDaily = useAppStoreKey('claudeUsageDaily')
  const codexFailure = useAppStoreKey('codexUsageFailure')
  const codexScanState = useAppStoreKey('codexUsageScanState')
  const codexSummary = useAppStoreKey('codexUsageSummary')
  const codexDaily = useAppStoreKey('codexUsageDaily')
  const openCodeFailure = useAppStoreKey('openCodeUsageFailure')
  const openCodeScanState = useAppStoreKey('openCodeUsageScanState')
  const openCodeSummary = useAppStoreKey('openCodeUsageSummary')
  const openCodeDaily = useAppStoreKey('openCodeUsageDaily')
  const museFailure = useAppStoreKey('museUsageFailure')
  const museScanState = useAppStoreKey('museUsageScanState')
  const museSummary = useAppStoreKey('museUsageSummary')
  const museDaily = useAppStoreKey('museUsageDaily')
  const antigravityFailure = useAppStoreKey('antigravityUsageFailure')
  const antigravityScanState = useAppStoreKey('antigravityUsageScanState')
  const antigravitySummary = useAppStoreKey('antigravityUsageSummary')
  const antigravityDaily = useAppStoreKey('antigravityUsageDaily')
  const cursorFailure = useAppStoreKey('cursorUsageFailure')
  const cursorScanState = useAppStoreKey('cursorUsageScanState')
  const cursorSummary = useAppStoreKey('cursorUsageSummary')
  const cursorDaily = useAppStoreKey('cursorUsageDaily')

  const observeClaudeUsage = appStoreActions.observeClaudeUsage
  const observeCodexUsage = appStoreActions.observeCodexUsage
  const observeOpenCodeUsage = appStoreActions.observeOpenCodeUsage
  const observeMuseUsage = appStoreActions.observeMuseUsage
  const observeAntigravityUsage = appStoreActions.observeAntigravityUsage
  const observeCursorUsage = appStoreActions.observeCursorUsage

  const refreshClaudeUsage = appStoreActions.refreshClaudeUsage
  const refreshCodexUsage = appStoreActions.refreshCodexUsage
  const refreshOpenCodeUsage = appStoreActions.refreshOpenCodeUsage
  const refreshMuseUsage = appStoreActions.refreshMuseUsage
  const refreshAntigravityUsage = appStoreActions.refreshAntigravityUsage
  const refreshCursorUsage = appStoreActions.refreshCursorUsage

  const enableClaudeUsage = appStoreActions.enableClaudeUsage
  const enableCodexUsage = appStoreActions.enableCodexUsage
  const enableOpenCodeUsage = appStoreActions.enableOpenCodeUsage
  const enableMuseUsage = appStoreActions.enableMuseUsage
  const enableAntigravityUsage = appStoreActions.enableAntigravityUsage
  const enableCursorUsage = appStoreActions.enableCursorUsage
  const recordFeatureInteraction = appStoreActions.recordFeatureInteraction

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
