import type {
  CursorUsageBreakdownRow,
  CursorUsageDailyPoint,
  CursorUsageSessionRow,
  CursorUsageSummary
} from '../../../../shared/agent-usage/analytics/cursor-usage-types'
import { CodexUsageDailyChart } from './CodexUsageDailyChart'
import { UsageBreakdownSection, type UsageBreakdownRow } from './UsageBreakdownSection'
import { UsageRecentSessionsTable } from './UsageRecentSessionsTable'
import { useTranslate } from '@/i18n/use-translate'

type CursorUsageDetailsProps = {
  daily: CursorUsageDailyPoint[]
  modelBreakdown: CursorUsageBreakdownRow[]
  projectBreakdown: CursorUsageBreakdownRow[]
  recentSessions: CursorUsageSessionRow[]
  summary: CursorUsageSummary | null | undefined
}

function toBreakdownRows(rows: CursorUsageBreakdownRow[]): UsageBreakdownRow[] {
  return rows.map((row) => ({
    key: row.key,
    label: row.label,
    tokens: row.totalTokens,
    sessions: row.sessions,
    eventsOrTurns: row.events
  }))
}

export function CursorUsageDetails({
  daily,
  modelBreakdown,
  projectBreakdown,
  recentSessions,
  summary
}: CursorUsageDetailsProps): React.JSX.Element {
  const t = useTranslate()
  const inputHeading =
    summary?.tokenSource === 'context'
      ? t('auto.components.stats.CursorUsagePane.contextColumn', 'Context')
      : t('auto.components.stats.OpenCodeUsagePane.0f2f266c9d', 'Input')

  const tokenDaily = daily.filter((entry) => entry.totalTokens > 0)

  return (
    <>
      {tokenDaily.length > 0 ? <CodexUsageDailyChart daily={tokenDaily} /> : null}

      <div className="grid gap-4 xl:grid-cols-2">
        <UsageBreakdownSection
          title={t('auto.components.stats.OpenCodeUsagePane.040c044d39', 'By model')}
          topLabel={t('auto.components.stats.OpenCodeUsagePane.a15206a63a', 'Top model:')}
          topValue={summary?.topModel}
          rows={toBreakdownRows(modelBreakdown)}
          eventsOrTurns="events"
        />
        <UsageBreakdownSection
          title={t('auto.components.stats.OpenCodeUsagePane.0f0a1684bb', 'By project')}
          topLabel={t('auto.components.stats.OpenCodeUsagePane.048ffe4d65', 'Top project:')}
          topValue={summary?.topProject}
          rows={toBreakdownRows(projectBreakdown)}
          eventsOrTurns="events"
        />
      </div>

      <UsageRecentSessionsTable
        title={t('auto.components.stats.OpenCodeUsagePane.4799177b1c', 'Recent sessions')}
        description={t(
          'auto.components.stats.CursorUsagePane.recentSessionsDescription',
          'Most recent local Cursor sessions in this scope.'
        )}
        headings={[
          t('auto.components.stats.OpenCodeUsagePane.d97bdf6e27', 'Last active'),
          t('auto.components.stats.OpenCodeUsagePane.a4738de041', 'Project'),
          t('auto.components.stats.OpenCodeUsagePane.08c78441b7', 'Model'),
          t('auto.components.stats.OpenCodeUsagePane.d416f5cf92', 'Events'),
          inputHeading,
          t('auto.components.stats.OpenCodeUsagePane.dfc4513657', 'Output'),
          t('auto.components.stats.OpenCodeUsagePane.349f7c3f5c', 'Total')
        ]}
        unknownModel={t('auto.components.stats.OpenCodeUsagePane.362231082f', 'Unknown')}
        rows={recentSessions}
        getActivity={(row) => row.events}
        getTrailingTokens={(row) => row.totalTokens}
      />
    </>
  )
}
