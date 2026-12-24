import { useEffect, useState } from 'react'
import { i18n, loadRendererUiLanguage } from '@/i18n/i18n'
import { defineFixture } from '../../../../component-fixtures/component-fixture'
import type {
  NativeChatMessage,
  NativeChatSubagentGroupBlock
} from '../../../../../../shared/native-chat/native-chat-types'
import type { NativeChatSubagentRow } from '../../../../../../shared/native-chat/transcript/native-chat-transcript-projection'
import { NativeChatSubagentRun } from '../NativeChatSubagentRun'
import { NativeChatSubagentActivityProvider } from './NativeChatSubagentActivityContext'
import { WorkerDockRoster } from '../../tools/tasks/dock/WorkerDockRoster'
import type { WorkerDockRowView } from '../../tools/tasks/dock/WorkerDockRow'
import { NativeChatWorkerDockFrame } from '../../tools/tasks/dock/NativeChatWorkerDockFrame'

const now = Date.now()

function ZhLocaleGate({ children }: { children: React.ReactNode }): React.JSX.Element {
  const [ready, setReady] = useState(i18n.language === 'zh')
  useEffect(() => {
    let active = true
    void loadRendererUiLanguage('zh')
      .then((locale) => i18n.changeLanguage(locale))
      .finally(() => {
        if (active) {
          setReady(true)
        }
      })
    return () => {
      active = false
    }
  }, [])
  return ready ? <>{children}</> : <div className="p-4 text-xs text-muted-foreground">…</div>
}

function stepRow(
  agentId: string,
  id: string,
  name: string,
  input: Record<string, unknown>,
  state: 'running' | 'completed' | 'failed' = 'completed',
  isError = false
): NativeChatSubagentRow {
  const message: NativeChatMessage = {
    id,
    role: 'assistant',
    timestamp: now - 3_000,
    source: 'transcript',
    agentId,
    blocks: [
      { type: 'tool-call', callId: `call-${id}`, name, input, state },
      ...(state !== 'running'
        ? [{ type: 'tool-result' as const, callId: `call-${id}`, output: '', isError }]
        : [])
    ]
  }
  return { message, turnKey: undefined }
}

const zhRunningBlock: NativeChatSubagentGroupBlock = {
  type: 'subagent-group',
  groupId: 'zh-parallel-running',
  agents: [
    {
      id: 'zh-a1',
      label: '排查流式日志放大问题',
      state: 'completed',
      tokens: 8_400,
      startedAt: now - 11_800,
      settledAt: now - 7_100,
      model: 'gpt-6.2-sol',
      lastMessage: '已定位到 3 处多余的整行重投影，首帧渲染耗时可降低 62%'
    },
    {
      id: 'zh-a2',
      label: '重构 Worker Dock 并行树视图',
      state: 'working',
      tokens: 14_200,
      startedAt: now - 9_600,
      model: 'gpt-6.2-sol',
      effort: 'high'
    },
    {
      id: 'zh-a3',
      label: '补齐简体中文文案与单元测试',
      state: 'working',
      tokens: 6_900,
      startedAt: now - 6_300,
      model: 'claude-opus-5-5'
    }
  ]
}

const zhRunningRows = new Map<string, readonly NativeChatSubagentRow[]>([
  [
    'zh-a1',
    [
      stepRow('zh-a1', 's1', 'Grep', { pattern: 'subagentRows' }),
      stepRow('zh-a1', 's2', 'Read', { file_path: 'src/renderer/src/components/native-chat/NativeChatMessageList.tsx' })
    ]
  ],
  [
    'zh-a2',
    [
      stepRow('zh-a2', 's3', 'Read', { file_path: 'src/renderer/src/components/native-chat/tools/tasks/dock/WorkerDockRoster.tsx' }),
      stepRow('zh-a2', 's4', 'Read', { file_path: 'src/renderer/src/components/native-chat/tools/tasks/dock/WorkerDockGroupedRows.tsx' }),
      stepRow('zh-a2', 's5', 'Bash', { command: 'pnpm vitest run worker-dock-popover.test.tsx' }, 'failed', true),
      stepRow('zh-a2', 's6', 'Edit', { file_path: 'src/renderer/src/components/native-chat/tools/tasks/dock/WorkerDockRow.tsx' }, 'running')
    ]
  ],
  [
    'zh-a3',
    [
      stepRow('zh-a3', 's7', 'Read', { file_path: 'src/renderer/src/i18n/locales/zh.json' }),
      stepRow('zh-a3', 's8', 'Edit', { file_path: 'src/renderer/src/components/native-chat/subagents/parallel-run/ParallelRunTreeCard.test.tsx' }, 'running')
    ]
  ]
])

const zhDoneBlock: NativeChatSubagentGroupBlock = {
  type: 'subagent-group',
  groupId: 'zh-parallel-done',
  agents: [
    {
      id: 'zh-d1',
      label: '排查流式日志放大问题',
      state: 'completed',
      tokens: 8_400,
      startedAt: now - 14_000,
      settledAt: now - 9_300,
      lastMessage: '已定位 3 处冗余投影并收敛为 Context 透传'
    },
    {
      id: 'zh-d2',
      label: '重构 Worker Dock 并行树视图',
      state: 'completed',
      tokens: 15_600,
      startedAt: now - 14_000,
      settledAt: now - 6_200,
      lastMessage: '已在 2+ 工作智能体场景下启用分支树与状态胶囊'
    },
    {
      id: 'zh-d3',
      label: '补齐简体中文文案与单元测试',
      state: 'completed',
      tokens: 7_200,
      startedAt: now - 14_000,
      settledAt: now - 8_100,
      lastMessage: '新增 5 项单测全部通过，设计系统检查 0 警告'
    }
  ]
}

const zhWorkers: WorkerDockRowView[] = [
  {
    kind: 'worker',
    id: 'dock:zh-1',
    dispatchId: 'ctx_zh_1',
    source: 'zh-source',
    name: 'ORCA-31',
    title: '实现子智能体并行树卡片',
    agent: 'codex',
    model: 'gpt-6.2-sol',
    state: 'running',
    changedAt: now - 18_000,
    startedAt: now - 95_000,
    progressNote: '正在运行 renderer 类型检查与单测',
    progressUpdatedAt: now - 12_000,
    reason: null,
    settlement: null,
    resultId: null,
    stoppable: true,
    ownerActionsAvailable: true
  },
  {
    kind: 'worker',
    id: 'dock:zh-2',
    dispatchId: 'ctx_zh_2',
    source: 'zh-source',
    name: 'ORCA-32',
    title: '迁移工作树目录索引缓存',
    agent: 'claude',
    model: 'claude-opus-5-5',
    state: 'needs-you',
    changedAt: now - 35_000,
    startedAt: now - 130_000,
    question: '是否允许在预发环境执行索引迁移脚本？',
    reason: null,
    settlement: null,
    resultId: null,
    stoppable: false,
    ownerActionsAvailable: true
  },
  {
    kind: 'worker',
    id: 'dock:zh-3',
    dispatchId: 'ctx_zh_3',
    source: 'zh-source',
    name: 'ORCA-33',
    title: '同步上游翻译词条',
    agent: 'antigravity',
    model: 'gemini-3-pro',
    state: 'failed',
    changedAt: now - 60_000,
    startedAt: now - 180_000,
    reason: '词条校验失败：zh.json 缺少 1 个复数键',
    settlement: 'settled:zh-3',
    resultId: 'result:zh-3',
    stoppable: false,
    ownerActionsAvailable: true
  }
]

export const phase1RunningZh = defineFixture({
  width: 600,
  render: () => (
    <ZhLocaleGate>
      <div className="native-chat-appearance bg-chat-pane p-4">
        <NativeChatSubagentActivityProvider subagentRows={zhRunningRows}>
          <NativeChatSubagentRun block={zhRunningBlock} onOpenSubagent={() => {}} />
        </NativeChatSubagentActivityProvider>
      </div>
    </ZhLocaleGate>
  )
})

export const phase1DoneZh = defineFixture({
  width: 600,
  render: () => (
    <ZhLocaleGate>
      <div className="native-chat-appearance bg-chat-pane p-4">
        <NativeChatSubagentActivityProvider subagentRows={zhRunningRows}>
          <NativeChatSubagentRun block={zhDoneBlock} onOpenSubagent={() => {}} />
        </NativeChatSubagentActivityProvider>
      </div>
    </ZhLocaleGate>
  )
})

export const phase2WorkerDockZh = defineFixture({
  width: 620,
  render: () => (
    <ZhLocaleGate>
      <div className="native-chat-appearance relative flex h-[340px] flex-col justify-end bg-chat-pane p-4">
        <NativeChatWorkerDockFrame>
          <WorkerDockRoster
            identities={zhWorkers}
            rows={new Map(zhWorkers.map((row) => [row.id, row]))}
            visible
            expanded
            onExpandedChange={() => {}}
            pending={new Set()}
            stopAll={{ pending: false, onStop: () => {} }}
            onOpen={() => {}}
            onAction={() => {}}
            onClearAll={() => {}}
          />
        </NativeChatWorkerDockFrame>
      </div>
    </ZhLocaleGate>
  )
})
