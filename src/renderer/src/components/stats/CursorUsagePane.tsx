import { Activity, Cpu, DatabaseZap, FolderKanban, Sigma, Sparkles } from 'lucide-react'
import type {
  CursorUsageRange,
  CursorUsageScope
} from '../../../../shared/agent-usage/analytics/cursor-usage-types'
import { useAppStore } from '../../store'
import { useUsageObservation } from '../../store/slices/usage/use-usage-observation'
import { ClaudeUsageLoadingState } from './ClaudeUsageLoadingState'
import { CursorUsageDetails } from './CursorUsageDetails'
import { StatCard } from './StatCard'
import { UsageFilterRadioGroup, UsageTrackingPaneShell } from './UsageTrackingPaneShell'
import { usageFailureMessage } from './usage-failure-message'
import { formatTokens, formatUpdatedAt } from './usage-formatters'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'

const RANGE_OPTIONS: CursorUsageRange[] = ['7d', '30d', '90d', 'all']

export function CursorUsagePane(): React.JSX.Element {
  const t = useTranslate()
  const intlLocale = useIntlLocale()
  const scanState = useAppStore((state) => state.cursorUsageScanState)
  const failure = useAppStore((state) => state.cursorUsageFailure)
  const failureMessage = usageFailureMessage(failure, t)
  const summary = useAppStore((state) => state.cursorUsageSummary)
  const daily = useAppStore((state) => state.cursorUsageDaily)
  const modelBreakdown = useAppStore((state) => state.cursorUsageModelBreakdown)
  const projectBreakdown = useAppStore((state) => state.cursorUsageProjectBreakdown)
  const recentSessions = useAppStore((state) => state.cursorUsageRecentSessions)
  const scope = useAppStore((state) => state.cursorUsageScope)
  const range = useAppStore((state) => state.cursorUsageRange)
  const observeCursorUsage = useAppStore((state) => state.observeCursorUsage)
  const setCursorUsageEnabled = useAppStore((state) => state.setCursorUsageEnabled)
  const refreshCursorUsage = useAppStore((state) => state.refreshCursorUsage)
  const setCursorUsageScope = useAppStore((state) => state.setCursorUsageScope)
  const setCursorUsageRange = useAppStore((state) => state.setCursorUsageRange)
  const recordFeatureInteraction = useAppStore((state) => state.recordFeatureInteraction)

  useUsageObservation(observeCursorUsage)

  const scopeOptions: { value: CursorUsageScope; label: string }[] = [
    {
      value: 'orca',
      label: t('auto.components.stats.OpenCodeUsagePane.e04c58327c', 'Orca worktrees only')
    },
    {
      value: 'all',
      label: t('auto.components.stats.CursorUsagePane.scopeAll', 'All local Cursor usage')
    }
  ]
  const rangeLabels: Record<CursorUsageRange, string> = {
    '7d': t('auto.components.stats.OpenCodeUsagePane.rangeLast7Days', 'Last 7 days'),
    '30d': t('auto.components.stats.OpenCodeUsagePane.rangeLast30Days', 'Last 30 days'),
    '90d': t('auto.components.stats.OpenCodeUsagePane.rangeLast90Days', 'Last 90 days'),
    all: t('auto.components.stats.OpenCodeUsagePane.rangeAllTime', 'All time')
  }

  const handleSetEnabled = (enabled: boolean): void => {
    recordFeatureInteraction('usage-tracking')
    void setCursorUsageEnabled(enabled)
  }

  const title = t('auto.components.stats.CursorUsagePane.title', 'Cursor Usage Tracking')
  const enableLabel = t(
    'auto.components.stats.CursorUsagePane.enableLabel',
    'Enable Cursor usage analytics'
  )

  if (!scanState?.enabled) {
    return (
      <UsageTrackingPaneShell
        enabled={false}
        failure={failureMessage}
        stateKnown={scanState !== null}
        retry={{ label: t('usage.failure.retry', 'Refresh'), onRefresh: refreshCursorUsage }}
        title={title}
        disabledDescription={t(
          'auto.components.stats.CursorUsagePane.disabledDescription',
          'Reads local Cursor IDE state and CLI/ACP session history in read-only mode to show token, model, project, and session stats.'
        )}
        enableLabel={enableLabel}
        onEnabledChange={handleSetEnabled}
      />
    )
  }

  if (
    !failureMessage &&
    !summary &&
    (scanState.isScanning || scanState.lastScanCompletedAt === null)
  ) {
    return (
      <ClaudeUsageLoadingState
        title={title}
        summaryCardCount={6}
        summaryGridClassName="md:grid-cols-3"
      />
    )
  }

  const hasAnyData = summary?.hasAnyCursorData ?? scanState.hasAnyCursorData
  const tokenSource = summary?.tokenSource ?? 'none'
  const inputLabel =
    tokenSource === 'context'
      ? t('auto.components.stats.CursorUsagePane.contextTokensLabel', 'Context tokens')
      : t('auto.components.stats.OpenCodeUsagePane.d637a892ed', 'Input tokens')

  const sourceNote =
    tokenSource === 'context'
      ? t(
          'auto.components.stats.CursorUsagePane.contextOnlyNote',
          'Cursor Desktop stores context-window token totals per session without separate output or cost breakdown, so no cost estimate is shown.'
        )
      : tokenSource === 'mixed'
        ? t(
            'auto.components.stats.CursorUsagePane.mixedSourceNote',
            'Combines exact token counts with Cursor Desktop context-window snapshots where per-turn splits are not stored locally.'
          )
        : tokenSource === 'none'
          ? t(
              'auto.components.stats.CursorUsagePane.noTokensNote',
              'Local Cursor transcripts in this scope record session and turn activity without local token counts.'
            )
          : t(
              'auto.components.stats.CursorUsagePane.noCostNote',
              'Cursor local logs record tokens without cost data, so no cost estimate is shown.'
            )

  return (
    <UsageTrackingPaneShell
      enabled
      failure={failureMessage}
      title={title}
      status={
        <>
          {formatUpdatedAt(scanState.lastScanCompletedAt, t, intlLocale)}
          {scanState.lastScanError
            ? t(
                'auto.components.stats.OpenCodeUsagePane.6cc7782458',
                ' • Last scan error: {{value0}}',
                { value0: scanState.lastScanError }
              )
            : ''}
        </>
      }
      isRefreshing={scanState.isScanning}
      hasData={hasAnyData}
      enableLabel={enableLabel}
      optionsLabel={t('auto.components.stats.CursorUsagePane.optionsLabel', 'Cursor usage options')}
      filtersLabel={t('auto.components.stats.OpenCodeUsagePane.01583b30aa', 'Filters')}
      refreshAriaLabel={t(
        'auto.components.stats.CursorUsagePane.refreshAriaLabel',
        'Refresh Cursor usage'
      )}
      refreshLabel={t('auto.components.stats.OpenCodeUsagePane.603cd138dc', 'Refresh')}
      filterSections={[
        <UsageFilterRadioGroup
          key="scope"
          label={t('auto.components.stats.OpenCodeUsagePane.40d283c837', 'Scope')}
          value={scope}
          options={scopeOptions}
          onValueChange={(value) => void setCursorUsageScope(value)}
        />,
        <UsageFilterRadioGroup
          key="range"
          label={t('auto.components.stats.OpenCodeUsagePane.b5ed5c9fd0', 'Range')}
          value={range}
          options={RANGE_OPTIONS.map((value) => ({ value, label: rangeLabels[value] }))}
          onValueChange={(value) => void setCursorUsageRange(value)}
        />
      ]}
      selectionSummary={
        <>
          {scopeOptions.find((option) => option.value === scope)?.label} • {rangeLabels[range]}
        </>
      }
      emptyMessage={t(
        'auto.components.stats.CursorUsagePane.emptyMessage',
        'No local Cursor usage found yet for this scope.'
      )}
      onEnabledChange={handleSetEnabled}
      onRefresh={() => void refreshCursorUsage()}
    >
      <>
        <div className="grid gap-3 md:grid-cols-3">
          <StatCard
            label={inputLabel}
            value={formatTokens(summary?.inputTokens ?? 0, intlLocale)}
            icon={<Sparkles className="size-4" />}
          />
          <StatCard
            label={t('auto.components.stats.OpenCodeUsagePane.7aa4d8ce35', 'Output tokens')}
            value={formatTokens(summary?.outputTokens ?? 0, intlLocale)}
            icon={<Activity className="size-4" />}
          />
          <StatCard
            label={t('auto.components.stats.OpenCodeUsagePane.603504ee3b', 'Cached input')}
            value={formatTokens(summary?.cachedInputTokens ?? 0, intlLocale)}
            icon={<DatabaseZap className="size-4" />}
          />
          <StatCard
            label={t('auto.components.stats.OpenCodeUsagePane.7e9433469a', 'Sessions / Events')}
            value={`${(summary?.sessions ?? 0).toLocaleString(intlLocale)} / ${(summary?.events ?? 0).toLocaleString(intlLocale)}`}
            icon={<FolderKanban className="size-4" />}
          />
          <StatCard
            label={t('auto.components.stats.UsageOverviewPane.3887b94ce5', 'Total tokens')}
            value={formatTokens(summary?.totalTokens ?? 0, intlLocale)}
            icon={<Sigma className="size-4" />}
          />
          <StatCard
            label={t('auto.components.stats.CursorUsagePane.topModelCard', 'Top model')}
            value={
              summary?.topModel ??
              t('auto.components.stats.UsageBreakdownSection.7765a4c3e1', 'n/a')
            }
            icon={<Cpu className="size-4" />}
          />
        </div>
        <p className="px-1 text-xs text-muted-foreground">{sourceNote}</p>

        <CursorUsageDetails
          daily={daily}
          modelBreakdown={modelBreakdown}
          projectBreakdown={projectBreakdown}
          recentSessions={recentSessions}
          summary={summary}
        />
      </>
    </UsageTrackingPaneShell>
  )
}
