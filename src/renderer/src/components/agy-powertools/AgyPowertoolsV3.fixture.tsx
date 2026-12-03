import { ArrowUp, ChevronLeft, Paperclip, RefreshCw, ShieldAlert } from 'lucide-react'
import { AgentIcon } from '@/components/agent/icons/AgentIcon'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { TooltipProvider } from '@/components/ui/tooltip'
import { defineFixture } from '../../component-fixtures/component-fixture'
import { getDefaultSettings } from '../../../../shared/orca-profiles/constants'
import { createEmptyRateLimitState } from '../../../../shared/agent-usage/rate-limits/rate-limit-state-factory'
import type { ProviderRateLimits } from '../../../../shared/agent-usage/rate-limits/rate-limit-types'
import { SettingsGroup } from '../settings/section-layout/SettingsGroup'
import { SettingsNavigationRow } from '../settings/form-controls/SettingsNavigationRow'
import { AgyPowertoolsSettingsPane } from '../settings/agy-powertools/AgyPowertoolsSettingsPane'
import { UsageRosterPanel } from '../status-bar/usage/UsageRosterPanel'
import { ProviderPanel } from '../status-bar/usage/provider-usage-panel'
import { ProviderSegment } from '../status-bar/usage/StatusBarProviderSegment'
import { UsageDisplayToggle } from '../status-bar/usage/usage-meter'
import { AgyBotLiveHud } from './AgyBotLiveHud'
import { AgyComposerWorkingGlow } from './AgyComposerFrameOverlays'
import { AgyContextBreakdownPopover } from './AgyContextBreakdownPopover'
import { AgyThroughputSparkline } from './AgyThroughputSparkline'
import {
  ensureChineseLocale,
  SAMPLE_ANALYTICS,
  SAMPLE_CONTEXT,
  SAMPLE_LIMITS,
  SAMPLE_STEPS,
  SAMPLE_SUBAGENTS,
  SAMPLE_THROUGHPUT
} from './__fixtures__/agy-powertools-samples'

const zhFixtureSettings = (overrides: Record<string, unknown> = {}) => ({
  ...getDefaultSettings('/Users/dev'),
  uiLanguage: 'zh' as const,
  ...overrides
})

const NOW = Date.UTC(2026, 11, 3, 15, 30, 0)
const DAY = 86_400_000

const SAMPLE_CURSOR_LIMITS: ProviderRateLimits = {
  provider: 'cursor',
  planType: 'Pro Plus',
  session: null,
  weekly: null,
  monthly: {
    usedPercent: 2,
    windowMinutes: 43_200,
    resetsAt: NOW + 21.6 * DAY,
    resetDescription: null
  },
  buckets: [
    {
      name: 'Cursor Models',
      usedPercent: 2,
      windowMinutes: 43_200,
      resetsAt: NOW + 21.6 * DAY,
      resetDescription: null
    },
    {
      name: 'Other Models',
      usedPercent: 0,
      windowMinutes: 43_200,
      resetsAt: NOW + 21.6 * DAY,
      resetDescription: null
    }
  ],
  updatedAt: NOW - 4 * 60_000,
  error: null,
  status: 'ok'
}

const SAMPLE_CODEX_LIMITS: ProviderRateLimits = {
  provider: 'codex',
  planType: 'Prolite',
  session: {
    usedPercent: 0,
    windowMinutes: 300,
    resetsAt: NOW + 4.5 * 3_600_000,
    resetDescription: null
  },
  weekly: {
    usedPercent: 0,
    windowMinutes: 10_080,
    resetsAt: NOW + 6.9 * DAY,
    resetDescription: null
  },
  updatedAt: NOW - 4 * 60_000,
  error: null,
  status: 'ok'
}

export const v3BottomLeftUsageAntigravity = defineFixture({
  width: 960,
  store: {
    settings: zhFixtureSettings(),
    usagePercentageDisplay: 'used',
    rateLimits: {
      ...createEmptyRateLimitState(),
      codex: SAMPLE_CODEX_LIMITS,
      antigravity: SAMPLE_LIMITS,
      cursor: SAMPLE_CURSOR_LIMITS
    }
  },
  interact: ensureChineseLocale,
  render: () => (
    <TooltipProvider>
      <div className="flex min-h-[460px] flex-col justify-between bg-background p-6">
        <div className="flex items-start gap-2.5">
          <div className="relative h-[370px] w-[430px]">
            <DropdownMenu open modal={false}>
              <DropdownMenuTrigger asChild>
                <span className="sr-only">Usage</span>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                side="bottom"
                align="start"
                avoidCollisions={false}
                variant="picker"
                className="w-[430px]"
              >
                <UsageRosterPanel
                  providers={[SAMPLE_LIMITS, SAMPLE_CURSOR_LIMITS, SAMPLE_CODEX_LIMITS]}
                  display="used"
                  statusBarUsageMode="compact"
                  onStatusBarUsageModeChange={() => {}}
                  isRefreshing={false}
                  onRefresh={() => {}}
                  onOpenProvider={() => {}}
                  onSignIn={() => {}}
                  canSignIn={() => false}
                  onManageAccounts={() => {}}
                  onUsageDetails={() => {}}
                />
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          <div className="w-[430px] rounded-xl border border-border bg-popover p-4 text-popover-foreground shadow-xl">
            <ProviderPanel
              p={SAMPLE_LIMITS}
              usagePercentageDisplay="used"
              headerAction={<UsageDisplayToggle />}
            />
          </div>
        </div>

        <div className="mt-6 flex items-center gap-4 border-t border-border bg-card/80 px-3 py-1.5 text-[11px]">
          <span className="text-muted-foreground">已用</span>
          <ProviderSegment
            p={SAMPLE_CODEX_LIMITS}
            display="used"
            mode="compact"
            barMode="compact"
            countdownActive={false}
          />
          <ProviderSegment
            p={SAMPLE_LIMITS}
            display="used"
            mode="compact"
            barMode="compact"
            countdownActive={false}
          />
          <ProviderSegment
            p={SAMPLE_CURSOR_LIMITS}
            display="used"
            mode="compact"
            barMode="compact"
            countdownActive={false}
          />
          <RefreshCw className="size-3 text-muted-foreground" />
        </div>
      </div>
    </TooltipProvider>
  )
})

export const v3FloatingTaskHudHover = defineFixture({
  width: 780,
  store: {
    settings: zhFixtureSettings()
  },
  interact: ensureChineseLocale,
  render: () => (
    <div className="flex min-h-[680px] flex-col justify-end bg-chat-pane p-6">
      <div className="mx-auto w-full max-w-[700px]">
        <div className="relative mb-2">
          <AgyBotLiveHud
            mode="floating"
            defaultOpen
            phase="tool"
            phaseDetail="edit_file AgyContextBreakdownPopover.tsx"
            steps={SAMPLE_STEPS}
            subagents={SAMPLE_SUBAGENTS}
            showParticleSphere
          />
        </div>
        <div className="agy-surface-card relative rounded-xl border border-chat-composer-border bg-chat-composer-surface p-2.5">
          <div className="min-h-10 px-1.5 py-1 text-sm text-chat-foreground-faint">
            随心输入，@ 提及 bots 或文件，/ 使用命令
          </div>
          <div className="mt-1 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="inline-flex size-7 items-center justify-center rounded-md">
                <Paperclip className="size-4" />
              </span>
              <span className="inline-flex size-7 items-center justify-center rounded-md">
                <ShieldAlert className="size-4" />
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1.5 text-xs text-foreground">
                <AgentIcon agent="antigravity" size={14} />
                Gemini 4 Neon High
              </span>
              <div className="inline-flex items-center gap-0.5 rounded-md border border-border/60 bg-muted/30 px-1 py-0.5">
                <AgyContextBreakdownPopover snapshot={SAMPLE_CONTEXT} />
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

export const v3SettingsAntigravitySubpage = defineFixture({
  width: 1100,
  store: {
    settings: zhFixtureSettings({
      agyPowertools: {
        workingInputGlow: true,
        workingInputGlowPalette: 'gemini',
        workingInputGlowSpeed: 100
      }
    })
  },
  interact: ensureChineseLocale,
  render: () => (
    <div className="settings-view-shell grid grid-cols-[220px_1fr] bg-background">
      <aside className="border-r border-border bg-card/30 p-3 text-xs">
        <div className="mb-2 px-2 text-3xs font-semibold uppercase tracking-wider text-muted-foreground">
          能力与代理
        </div>
        <ul className="space-y-1">
          <li className="rounded-md px-2.5 py-1.5 text-muted-foreground">代理</li>
          <li className="rounded-md px-2.5 py-1.5 text-muted-foreground">MCP 服务器</li>
          <li className="rounded-md bg-accent px-2.5 py-1.5 font-medium text-foreground">
            AI 提供商账户
          </li>
          <li className="rounded-md px-2.5 py-1.5 text-muted-foreground">多代理编排</li>
          <li className="rounded-md px-2.5 py-1.5 text-muted-foreground">语音输入</li>
        </ul>
      </aside>
      <div className="space-y-6 p-6">
        <div className="flex items-center gap-2 border-b border-border pb-3 text-xs text-muted-foreground">
          <span>设置</span>
          <span>/</span>
          <span>AI 提供商账户</span>
          <span>/</span>
          <span className="font-medium text-foreground">Antigravity · AGY 增强工具</span>
        </div>

        <SettingsGroup
          title={
            <span className="flex items-center gap-2">
              <AgentIcon agent="antigravity" size={16} />
              Antigravity（入口预览）
            </span>
          }
          description="聊天和终端中的 agy 共用 agy 的 Google 账户。AGY Powertools 已整合在此卡片下作为子页面。"
        >
          <SettingsNavigationRow
            title="AGY 增强工具与用量看板"
            description="本轮周限额统计、53 周热力图、上下文遥测、悬浮任务进度、Beta 辅助与流光设置"
            onClick={() => {}}
          />
        </SettingsGroup>

        <div className="space-y-4 rounded-xl border border-border/80 bg-card/20 p-5">
          <Button type="button" variant="ghost-muted" size="sm" className="-ml-2">
            <ChevronLeft className="size-4" />
            返回 AI 提供商账户
          </Button>
          <div className="space-y-1">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
              <AgentIcon agent="antigravity" size={18} />
              Antigravity · AGY 增强工具
            </h2>
            <p className="text-sm text-muted-foreground">
              原生 Antigravity 遥测、本轮周限额周期统计、53 周热力图、悬浮任务进度与 Beta 辅助设置。
            </p>
          </div>
          <AgyPowertoolsSettingsPane initialAnalyticsOverride={SAMPLE_ANALYTICS} />
        </div>
      </div>
    </div>
  )
})

export const v3FlushWorkingGlow = defineFixture({
  width: 780,
  store: {
    settings: zhFixtureSettings({
      agyPowertools: {
        workingInputGlow: true,
        workingInputGlowPalette: 'gemini',
        workingInputGlowSpeed: 100
      }
    })
  },
  interact: ensureChineseLocale,
  render: () => (
    <div className="bg-chat-pane p-10">
      <div className="mx-auto w-full max-w-[680px]">
        <div className="agy-working-glow-frame rounded-xl">
          <AgyComposerWorkingGlow active palette="gemini" speedPercent={100} />
          <div className="group/composer relative z-[3] rounded-xl border border-chat-composer-border bg-chat-composer-surface p-2.5 shadow-xs [contain:paint]">
            <div className="min-h-14 px-2 py-1 text-sm text-chat-foreground-strong">
              贴合输入框原边框的细腻流光动效：零外扩双层边框、零边缘多余缝隙。
            </div>
            <div className="mt-1 flex items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Paperclip className="size-4" />
                <ShieldAlert className="size-4" />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="inline-flex items-center gap-1.5 text-xs text-foreground">
                  <AgentIcon agent="antigravity" size={14} />
                  Gemini 4 Neon High
                </span>
                <div className="inline-flex items-center gap-0.5 rounded-md border border-border/60 bg-muted/30 px-1 py-0.5">
                  <AgyContextBreakdownPopover snapshot={SAMPLE_CONTEXT} />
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
    </div>
  )
})
