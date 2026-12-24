import { ArrowUp, Paperclip } from 'lucide-react'
import { AgentIcon } from '@/components/agent/icons/AgentIcon'
import { defineFixture } from '../../component-fixtures/component-fixture'
import { getDefaultSettings } from '../../../../shared/orca-profiles/constants'
import { AgyAnalyticsDashboard } from '../settings/agy-powertools/AgyAnalyticsDashboard'
import { AgyBotLiveHud } from './AgyBotLiveHud'
import { AgyContextBreakdownPopover } from './AgyContextBreakdownPopover'
import { AgyThroughputSparkline } from './AgyThroughputSparkline'
import {
  ensureChineseLocale,
  SAMPLE_ANALYTICS,
  SAMPLE_CONTEXT,
  SAMPLE_STEPS,
  SAMPLE_SUBAGENTS,
  SAMPLE_THROUGHPUT
} from './__fixtures__/agy-powertools-samples'

export function zhFixtureSettings(overrides: Record<string, unknown> = {}) {
  return {
    ...getDefaultSettings('/Users/dev'),
    uiLanguage: 'zh' as const,
    ...overrides
  }
}

export const composerQuotaContext = defineFixture({
  width: 780,
  store: {
    settings: zhFixtureSettings()
  },
  interact: ensureChineseLocale,
  render: () => (
    <div className="flex min-h-[640px] flex-col justify-end bg-chat-pane p-6">
      <div className="mx-auto w-full max-w-[700px]">
        <div className="agy-surface-card relative rounded-xl border border-chat-composer-border bg-chat-composer-surface p-2.5">
          <div className="min-h-10 px-1.5 py-1 text-sm text-chat-foreground-strong">
            帮我核对本轮周限额周期统计，并检查上下文各分段 Token 占比。
          </div>
          <div className="mt-1 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="inline-flex size-7 items-center justify-center rounded-md">
                <Paperclip className="size-4" />
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-2.5 py-1 text-2xs font-medium text-foreground">
                <AgentIcon agent="antigravity" size={14} />
                Gemini 4 Neon (High)
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="inline-flex items-center gap-0.5 rounded-md border border-border/60 bg-muted/30 px-1 py-0.5">
                <AgyContextBreakdownPopover snapshot={SAMPLE_CONTEXT} defaultOpen />
                <AgyThroughputSparkline summary={SAMPLE_THROUGHPUT} />
              </div>
              <span className="inline-flex size-7 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <ArrowUp className="size-4" />
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
})

export const botHudExpanded = defineFixture({
  width: 400,
  store: {
    settings: zhFixtureSettings()
  },
  interact: ensureChineseLocale,
  render: () => (
    <div className="bg-background p-4">
      <AgyBotLiveHud
        mode="card"
        phase="streaming"
        phaseDetail="正在执行：运行单元测试并验证门禁"
        steps={SAMPLE_STEPS}
        subagents={SAMPLE_SUBAGENTS}
        showParticleSphere
        pinnedNarrow={false}
        onTogglePinNarrow={() => {}}
      />
    </div>
  )
})

export const botHudCollapsedNarrow = defineFixture({
  width: 320,
  store: {
    settings: zhFixtureSettings()
  },
  interact: ensureChineseLocale,
  render: () => (
    <div className="space-y-3 bg-background p-3">
      <AgyBotLiveHud
        mode="card"
        phase="tool"
        phaseDetail="正在执行：运行单元测试并验证门禁"
        steps={SAMPLE_STEPS}
        subagents={SAMPLE_SUBAGENTS}
        defaultCollapsed
        pinnedNarrow
        onTogglePinNarrow={() => {}}
      />
    </div>
  )
})

export const agyConfigAnalytics = defineFixture({
  width: 880,
  store: {
    settings: zhFixtureSettings()
  },
  interact: ensureChineseLocale,
  render: () => (
    <div className="settings-view-shell bg-background p-6">
      <div className="mx-auto max-w-[800px]">
        <AgyAnalyticsDashboard
          snapshot={SAMPLE_ANALYTICS}
          loading={false}
          range="weeklyQuota"
          currency="USD"
          pricingMode="standard"
          onRangeChange={() => {}}
          onCurrencyChange={() => {}}
          onPricingModeChange={() => {}}
          onRefresh={() => {}}
        />
      </div>
    </div>
  )
})
