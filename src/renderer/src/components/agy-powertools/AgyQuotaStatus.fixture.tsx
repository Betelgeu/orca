import { defineFixture } from '../../component-fixtures/component-fixture'
import { getDefaultSettings } from '../../../../shared/orca-profiles/constants'
import { createEmptyRateLimitState } from '../../../../shared/agent-usage/rate-limits/rate-limit-state-factory'
import type { ProviderRateLimits } from '../../../../shared/agent-usage/rate-limits/rate-limit-types'
import { ProviderPanel } from '../status-bar/usage/provider-usage-panel'
import { ProviderSegment } from '../status-bar/usage/StatusBarProviderSegment'
import { UsageUnitLabel } from '../status-bar/usage/usage-unit-label'
import { AgyDualRingQuota } from './AgyDualRingQuota'
import { useAgyDualRingQuota } from './use-agy-powertools-config'
import { ensureChineseLocale } from './__fixtures__/agy-powertools-samples'

const now = Date.now()
const session = {
  usedPercent: 10,
  windowMinutes: 300,
  resetsAt: now + 7_200_000,
  resetDescription: null
}
const weekly = {
  usedPercent: 23,
  windowMinutes: 10_080,
  resetsAt: now + 345_600_000,
  resetDescription: null
}
const good: ProviderRateLimits = {
  provider: 'antigravity',
  session,
  weekly,
  status: 'ok',
  updatedAt: now,
  error: null,
  buckets: [
    { ...session, name: 'Gemini Models · Five Hour', group: 'Gemini Models' },
    { ...weekly, name: 'Gemini Models · Weekly', group: 'Gemini Models' },
    {
      ...session,
      name: 'Claude and GPT models · Five Hour',
      group: 'Claude and GPT models',
      usedPercent: 0,
      resetsAt: null
    },
    {
      ...weekly,
      name: 'Claude and GPT models · Weekly',
      group: 'Claude and GPT models',
      usedPercent: 0,
      resetsAt: null
    }
  ]
}
const unavailable: ProviderRateLimits = {
  provider: 'antigravity',
  session: null,
  weekly: null,
  updatedAt: now,
  status: 'unavailable',
  error: 'No saved Antigravity account was found.',
  usageMetadata: {
    failureKind: 'keychain-unavailable',
    credentialSource: 'antigravity-vault-missing'
  }
}

function QuotaViews({ limits }: { limits: ProviderRateLimits }): React.JSX.Element {
  const { quota, refresh } = useAgyDualRingQuota()
  return (
    <div className="relative flex min-h-[500px] flex-col justify-between bg-background p-4">
      <div className="w-[340px] rounded-lg border border-border bg-popover p-3">
        <ProviderPanel p={limits} usagePercentageDisplay="used" />
      </div>
      <div className="flex items-center justify-end">
        <AgyDualRingQuota quota={quota} onRefresh={refresh} defaultOpen />
      </div>
      <div className="flex items-center gap-2 border-t border-border pt-2 text-xs">
        <UsageUnitLabel display="used" />
        <ProviderSegment p={limits} display="used" mode="compact" />
      </div>
    </div>
  )
}

function quotaFixture(limits: ProviderRateLimits) {
  return defineFixture({
    width: 760,
    store: {
      settings: { ...getDefaultSettings('/tmp'), uiLanguage: 'zh' },
      rateLimits: { ...createEmptyRateLimitState(), antigravity: limits }
    },
    interact: ensureChineseLocale,
    render: () => <QuotaViews limits={limits} />
  })
}

export const quotaReadyZh = quotaFixture(good)
export const quotaUnavailableZh = quotaFixture(unavailable)
