import { ArrowUp, Brain, ChevronDown, GitBranch, MessageSquarePlus, Terminal } from 'lucide-react'
import { defineFixture } from '../../component-fixtures/component-fixture'
import { getDefaultSettings } from '../../../../shared/orca-profiles/constants'
import { createEmptyRateLimitState } from '../../../../shared/agent-usage/rate-limits/rate-limit-state-factory'
import { structuredSessionSlashCommands } from '../../../../shared/agent-session/view/structured-agent-session-slash-menu'
import { withNativeChatOrcaCommands } from '../../../../shared/native-chat/input/commands/native-chat-orca-commands'
import { withNativeChatSideChatCommands } from '../../../../shared/native-chat/input/commands/native-chat-side-chat-command'
import { localizeSlashCommandDescription } from '../native-chat/composer/pickers/native-chat-slash-command-descriptions'
import { SettingsGroup } from '../settings/section-layout/SettingsGroup'
import { ForkUpdateSettingsSection } from '../settings/updates/ForkUpdateSettingsSection'
import { AgyComposerWorkingGlow } from './AgyComposerFrameOverlays'
import { AgyDualRingQuota } from './AgyDualRingQuota'
import { AgySidebarStatusStrip } from './AgySidebarStatusStrip'
import { AgyThinkingTranslationBlock } from './AgyThinkingTranslationBlock'
import { AgyThroughputSparkline } from './AgyThroughputSparkline'
import {
  ensureChineseLocale,
  SAMPLE_LIMITS,
  SAMPLE_QUOTA,
  SAMPLE_THROUGHPUT
} from './__fixtures__/agy-powertools-samples'

const zhFixtureSettings = (overrides: Record<string, unknown> = {}) => ({
  ...getDefaultSettings('/Users/dev'),
  uiLanguage: 'zh' as const,
  ...overrides
})

export const betaThinkingIntent = defineFixture({
  width: 740,
  store: {
    settings: zhFixtureSettings({
      agyPowertools: {
        betaThinkingTranslation: true,
        betaThinkingDisplayMode: 'bilingual',
        betaThinkingTargetLang: 'zh-CN',
        betaInputIntentPrediction: true
      }
    })
  },
  interact: ensureChineseLocale,
  render: () => (
    <div className="space-y-4 bg-chat-pane p-6">
      <div className="agy-surface-card rounded-2xl border border-border bg-card/85 p-4">
        <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <Brain className="agy-ctx-messages-text size-4" />
          <span>已思考 6 秒</span>
          <ChevronDown className="size-3.5" />
        </div>
        <AgyThinkingTranslationBlock
          forceEnabled
          markdown={
            'I should check `agy-quota-math.ts` first to confirm `resolveWeeklyQuotaCycleWindow` derives `resetTimeMs - 7d` without breaking offline fallback.\n\nWhen switching between `5h` and `weekly` pools, cached tokens should remain separated from uncached fresh input.'
          }
          initialTranslation={
            '我先检查 `agy-quota-math.ts`，确认 `resolveWeeklyQuotaCycleWindow` 在推导 `resetTimeMs - 7d` 时不会影响离线回退逻辑。\n\n在切换 `5h` 与 `weekly` 模型池时，缓存复用上下文应与本步新增输入保持独立统计。'
          }
        />
        <p className="mt-3 text-sm leading-relaxed text-foreground">
          已核对完成：本轮周限额周期统一以重置时间倒推 7 天为基准，并与缓存命中率统计解耦。
        </p>
      </div>

      <div className="agy-surface-card rounded-2xl border border-chat-composer-border bg-chat-composer-surface p-3">
        <div className="flex min-h-10 items-center gap-2 px-1.5 text-sm">
          <span className="text-chat-foreground-faint">
            顺便补上分支会话路径安全校验与 Fork 更新源的单元测试
          </span>
          <span className="shrink-0 rounded border border-border bg-muted/60 px-1.5 py-0.5 font-mono text-3xs text-muted-foreground">
            Tab
          </span>
        </div>
        <div className="mt-2 flex items-center justify-between border-t border-border/60 px-1.5 pt-2 text-3xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="agy-info-pill rounded-full px-1.5 py-0.5 font-medium">Beta</span>
            <span>输入框意图预测已就绪</span>
          </span>
          <div className="flex items-center gap-1.5">
            <span className="rounded border border-border px-1 py-0.5 font-mono">Tab</span>
            <span>采纳</span>
            <span>·</span>
            <span className="rounded border border-border px-1 py-0.5 font-mono">Esc</span>
            <span>关闭</span>
          </div>
        </div>
      </div>
    </div>
  )
})

export const sidebarWorkingGlow = defineFixture({
  width: 840,
  store: {
    settings: zhFixtureSettings({
      agyPowertools: {
        sidebarPowertoolsCard: true,
        workingInputGlow: true,
        workingInputGlowPalette: 'gemini',
        workingInputGlowSpeed: 100
      }
    }),
    rateLimits: {
      ...createEmptyRateLimitState(),
      antigravity: SAMPLE_LIMITS
    }
  },
  interact: ensureChineseLocale,
  render: () => (
    <div className="grid grid-cols-[268px_1fr] gap-0 overflow-hidden rounded-2xl border border-border bg-background">
      <aside className="flex flex-col justify-between border-r border-worktree-sidebar-border bg-worktree-sidebar pt-3 pb-2">
        <div className="space-y-1.5 px-3">
          <p className="text-3xs font-semibold uppercase tracking-wider text-muted-foreground">
            进行中的会话
          </p>
          <div className="relative overflow-hidden rounded-lg border border-border/70 bg-sidebar-accent px-2.5 py-2">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-xs font-medium text-foreground">
                orca / agy-powertools
              </span>
              <span className="agy-info-pill shrink-0 rounded-full px-1.5 py-0.5 text-3xs font-medium leading-none">
                进行中
              </span>
            </div>
            <span className="mt-0.5 block text-3xs text-muted-foreground">
              Antigravity · 正在执行测试
            </span>
            <div className="agy-sidebar-glow-sweep" />
          </div>
          <div className="relative overflow-hidden rounded-lg border border-border/50 bg-card/40 px-2.5 py-2">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-xs font-medium text-foreground">
                运行 Fork 更新检查
              </span>
              <span className="agy-pill-warn shrink-0 rounded-full px-1.5 py-0.5 text-3xs font-medium leading-none">
                待确认
              </span>
            </div>
            <div className="agy-sidebar-glow-sweep" data-state="waiting" />
          </div>
        </div>
        <div className="mt-24">
          <AgySidebarStatusStrip isWorkingOverride />
        </div>
      </aside>

      <div className="flex flex-col justify-end bg-chat-pane p-6">
        <div className="agy-working-glow-frame rounded-2xl">
          <AgyComposerWorkingGlow active palette="gemini" speedPercent={100} />
          <div className="relative z-[3] rounded-2xl border border-chat-composer-border bg-chat-composer-surface p-3 shadow-xs">
            <div className="min-h-12 px-1 text-sm text-chat-foreground-faint">
              Antigravity 正在流式输出验证结果…（工作时输入框流光已开启）
            </div>
            <div className="mt-2 flex items-center justify-between text-2xs text-muted-foreground">
              <span className="flex items-center gap-2">
                <span className="agy-info-pill rounded-full px-2 py-0.5 font-medium">
                  Gemini 炫彩 · 1.00x
                </span>
                <span>51.9%</span>
              </span>
              <div className="flex items-center gap-1.5">
                <AgyDualRingQuota quota={SAMPLE_QUOTA} />
                <AgyThroughputSparkline summary={SAMPLE_THROUGHPUT} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
})

function AgySlashMenuPreview(): React.JSX.Element {
  const base = structuredSessionSlashCommands('antigravity', ['clear', 'compact'], undefined)
  const withOrca = withNativeChatOrcaCommands(base, {
    resume: '打开智能体会话历史',
    fork: '从最新回复为此聊天创建分支'
  })
  const allCommands = withNativeChatSideChatCommands(withOrca, {
    side: '在此聊天旁的分支中顺便提个问题',
    btw: '在此聊天旁的分支中顺便提个问题',
    argumentHint: '<问题>',
    unavailableReason: null
  })
  const showcaseOrder = [
    'btw',
    'side',
    'fork',
    'compact',
    'new',
    'clear',
    'model',
    'plan',
    'goal',
    'schedule',
    'grill-me',
    'boost',
    'teamwork',
    'artifact'
  ]
  const visibleCommands = showcaseOrder
    .map((name) => allCommands.find((c) => c.name === name))
    .filter((c): c is NonNullable<typeof c> => c !== undefined)

  return (
    <div className="space-y-4 bg-chat-pane p-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-[1.15fr_0.85fr]">
        <div className="agy-surface-card overflow-hidden rounded-2xl border border-border bg-popover text-popover-foreground shadow-floating">
          <div className="flex items-center justify-between border-b border-border/80 px-3.5 py-2">
            <span className="flex items-center gap-1.5 text-2xs font-semibold text-foreground">
              <Terminal className="agy-ctx-messages-text size-3.5" />
              AGY 斜杠命令菜单
            </span>
            <span className="agy-info-pill rounded-full px-2 py-0.5 text-3xs font-medium">
              {visibleCommands.length} 个常用命令
            </span>
          </div>
          <ul className="divide-y divide-border/40 p-1.5">
            {visibleCommands.slice(0, 10).map((cmd, idx) => {
              const desc =
                localizeSlashCommandDescription(cmd.name, cmd.description) ?? cmd.description
              return (
                <li
                  key={cmd.name}
                  className={
                    idx === 0
                      ? 'flex items-center justify-between gap-2 rounded-lg bg-accent px-2.5 py-1.5 text-xs'
                      : 'flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs'
                  }
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="font-mono font-semibold text-foreground">/{cmd.name}</span>
                    {cmd.argumentHint ? (
                      <span className="rounded bg-muted px-1 py-0.5 font-mono text-3xs text-muted-foreground">
                        {cmd.argumentHint}
                      </span>
                    ) : null}
                  </span>
                  <span className="truncate text-2xs text-muted-foreground">{desc}</span>
                </li>
              )
            })}
          </ul>
        </div>

        <div className="flex flex-col justify-between gap-3">
          <div className="agy-surface-card rounded-2xl border border-border bg-card/85 p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
              <GitBranch className="agy-tone-ok size-4" />
              <span>/fork 分支会话</span>
              <span className="agy-pill-ok rounded-full px-2 py-0.5 text-3xs font-semibold">
                原生支持
              </span>
            </div>
            <p className="mt-1.5 text-2xs leading-relaxed text-muted-foreground">
              克隆当前 AGY 对话轨迹与脑区产物至独立分支标签页，保留上下文并独立探索替代方案。
            </p>
            <div className="mt-2.5 rounded-lg border border-border/70 bg-muted/40 px-2.5 py-2 text-2xs">
              <span className="agy-info-pill mr-1.5 rounded px-1.5 py-0.5 font-medium">分支 ·</span>
              <span className="font-medium text-foreground">AGY Powertools UI 重构</span>
            </div>
          </div>

          <div className="agy-surface-card rounded-2xl border border-chat-composer-border bg-chat-composer-surface p-3">
            <div className="flex items-center gap-2 text-sm">
              <span className="agy-info-pill inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-2xs font-semibold">
                <MessageSquarePlus className="size-3" />
                支线聊天
              </span>
              <span className="truncate text-chat-foreground-strong">
                顺便解释一下 5 小时限额与周限额重置周期怎么计算？
              </span>
            </div>
            <div className="mt-2.5 flex items-center justify-between border-t border-border/60 pt-2 text-3xs text-muted-foreground">
              <span>使用 /btw 或 /side 在独立支线中提问，不污染主会话上下文</span>
              <span className="inline-flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <ArrowUp className="size-3.5" />
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export const agySlashBtwFork = defineFixture({
  width: 840,
  store: {
    settings: zhFixtureSettings()
  },
  interact: ensureChineseLocale,
  render: () => <AgySlashMenuPreview />
})

export const orcaForkUpdateConfig = defineFixture({
  width: 780,
  store: {
    settings: zhFixtureSettings({
      updateSource: 'fork',
      forkUpdateRepo: 'Betelgeu/orca',
      forkUpdateChannel: 'releases',
      forkUpdateBranch: 'Betelgeu/agy-powertools',
      forkUpdateIncludePrereleases: true
    })
  },
  interact: ensureChineseLocale,
  render: () => (
    <div className="settings-view-shell bg-background p-6">
      <div className="mx-auto max-w-[720px]">
        <SettingsGroup title="Orca 更新">
          <ForkUpdateSettingsSection
            initialCheckResult={{
              ok: true,
              source: 'fork',
              channel: 'releases',
              repo: 'Betelgeu/orca',
              currentVersion: '1.4.268',
              latestVersion: '1.5.0-fork.2',
              tagName: 'v1.5.0-fork.2',
              releaseName: 'v1.5.0-fork.2 · AGY Powertools 增强版',
              releaseUrl: 'https://github.com/Betelgeu/orca/releases/tag/v1.5.0-fork.2',
              publishedAt: '2026-12-03T08:00:00Z',
              isPrerelease: true,
              updateAvailable: true,
              matchedAsset: {
                name: 'Orca-1.5.0-fork.2-arm64.dmg',
                downloadUrl:
                  'https://github.com/Betelgeu/orca/releases/download/v1.5.0-fork.2/Orca-1.5.0-fork.2-arm64.dmg',
                sizeBytes: 124_800_000,
                contentType: 'application/x-apple-diskimage'
              },
              notes:
                '包含全新 AGY Powertools 多色遥测看板、/btw 支线聊天与 /fork 原生分支会话，以及 Fork 仓库一键更新支持。'
            }}
          />
        </SettingsGroup>
      </div>
    </div>
  )
})
