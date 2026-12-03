import { ArrowUp, Paperclip } from 'lucide-react'
import { defineFixture } from '../../component-fixtures/component-fixture'
import { AgyBotLiveHud } from './AgyBotLiveHud'
import { AgyComposerQuotaHalo } from './AgyComposerFrameOverlays'
import { AgyContextBreakdownPopover } from './AgyContextBreakdownPopover'
import { AgyDualRingQuota } from './AgyDualRingQuota'
import { AgyThroughputSparkline } from './AgyThroughputSparkline'
import { AgyAnalyticsDashboard } from '../settings/agy-powertools/AgyAnalyticsDashboard'
import {
  ensureChineseLocale,
  SAMPLE_ANALYTICS,
  SAMPLE_CONTEXT,
  SAMPLE_QUOTA,
  SAMPLE_STEPS,
  SAMPLE_SUBAGENTS,
  SAMPLE_THROUGHPUT,
  zhFixtureSettings
} from './__fixtures__/agy-powertools-samples'

export const composerQuotaContext = defineFixture({
  width: 820,
  store: {
    settings: zhFixtureSettings()
  },
  interact: ensureChineseLocale,
  render: () => (
    <div className="flex min-h-[500px] flex-col justify-end bg-chat-pane p-6">
      <div className="mx-auto w-full max-w-[720px]">
        <div className="agy-working-glow-frame rounded-2xl">
          <AgyComposerQuotaHalo remainingPercent={94} tone="ok" haloTone="semantic" />
          <div className="agy-surface-card relative z-[3] rounded-2xl border border-chat-composer-border bg-chat-composer-surface p-3">
            <div className="min-h-11 px-1.5 py-1 text-sm text-chat-foreground-strong">
              帮我核对本轮周限额周期统计，并对比 Gemini 4 Neon 在各会话中的缓存复用表现。
            </div>
            <div className="mt-1 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span className="inline-flex size-7 items-center justify-center rounded-md hover:bg-accent">
                  <Paperclip className="size-4" />
                </span>
                <span className="rounded-full border border-border bg-muted/40 px-2.5 py-1 text-2xs font-medium text-foreground">
                  Gemini 4 Neon (High)
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <AgyContextBreakdownPopover snapshot={SAMPLE_CONTEXT} defaultOpen />
                <AgyDualRingQuota quota={SAMPLE_QUOTA} />
                <AgyThroughputSparkline summary={SAMPLE_THROUGHPUT} />
                <span className="inline-flex size-7 items-center justify-center rounded-full bg-primary text-primary-foreground">
                  <ArrowUp className="size-4" />
                </span>
              </div>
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
        phase="streaming"
        phaseDetail="正在执行：运行单元测试并验证门禁"
        steps={SAMPLE_STEPS}
        quota={SAMPLE_QUOTA}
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
        phase="tool"
        phaseDetail="正在执行：运行单元测试并验证门禁"
        steps={SAMPLE_STEPS}
        quota={SAMPLE_QUOTA}
        subagents={SAMPLE_SUBAGENTS}
        defaultCollapsed
        pinnedNarrow
        onTogglePinNarrow={() => {}}
      />
      <div className="rounded-xl border border-border bg-card/50 p-3 text-xs leading-relaxed text-muted-foreground">
        在窄分屏窗口下，任务进度 HUD 保持紧凑单行固定于顶部，下方对话流与代码预览完全不受遮挡。
      </div>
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
        <div className="mb-5">
          <h2 className="text-lg font-semibold text-foreground">AGY Powertools</h2>
          <p className="text-settings-detail text-muted-foreground">
            原生 Antigravity 遥测、本轮周限额周期用量看板、53 周热力图、实时任务 HUD 与 Beta
            实验功能。
          </p>
        </div>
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
