import { defineFixture } from '../../component-fixtures/component-fixture'
import { setRendererUiLanguage } from '@/i18n/i18n'
import { folderWorkspaceKey } from '../../../../shared/workspace/identity/workspace-scope'
import type { Tab } from '../../../../shared/workspace-layout/tab-groups/tab-types'
import { chat, fixtureFor } from '../bots/bot-sidebar-entry-fixture'
import { NativeChatSideChatLayout } from './NativeChatSideChatLayout'
import { NativeChatForkedFromContext } from './messages/actions/native-chat-fork-context'
import { NativeChatNoticeRow } from './messages/notices/NativeChatNoticeRow'
import { MessageRow } from './messages/rows/NativeChatMessageRow'
import { RealComposer } from './tools/tasks/dock/worker-dock-stack-fixture'
import { NativeChatComposerEditorOwner } from './composer/editor/native-chat-composer-editor-owner'

const home = chat('home', '主页', 'home', {}, { tab: true })
const branch = chat(
  'fork-1',
  '全双工推理 · 调度策略',
  'side',
  {},
  { tab: true, forkSourceId: 'home' }
)
const subbranch = chat(
  'fork-2',
  '全双工推理 · 性能验证',
  'side',
  {},
  { tab: true, forkSourceId: 'fork-1' }
)
const sidebar = fixtureFor([home, branch, subbranch])
const workspace = folderWorkspaceKey('fw-builder')
const openSource = () => {}
const tabs: Tab[] = [home, branch, subbranch].map((entry, index) => ({
  id: entry.chatId,
  entityId: entry.chatId,
  groupId: 'fixture-group',
  worktreeId: workspace,
  executionHostId: 'local',
  contentType: 'agent-session',
  label: entry.title,
  customLabel: null,
  color: null,
  sortOrder: index,
  createdAt: 1,
  agentSessionAgent: 'codex'
}))

function message(id: string, role: 'user' | 'assistant', text: string) {
  return (
    <MessageRow
      message={{
        id,
        role,
        timestamp: Date.now() - 60_000,
        source: 'transcript',
        blocks: [{ type: 'text', text }]
      }}
      expandSignal={false}
      onScrollMessageToTop={() => {}}
      agentName="Codex"
    />
  )
}

function Conversation({
  fork = false,
  temporary = false
}: {
  fork?: boolean
  temporary?: boolean
}) {
  return (
    <div className="native-chat-appearance flex h-full min-h-0 min-w-0 flex-1 flex-col text-chat-foreground">
      <div className="scrollbar-sleek flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5">
        {fork ? (
          <NativeChatForkedFromContext.Provider value={openSource}>
            <NativeChatNoticeRow
              block={{
                type: 'text',
                text: '主页',
                presentation: 'forked-from',
                forkedFrom: { sessionId: 'home' }
              }}
            />
          </NativeChatForkedFromContext.Provider>
        ) : null}
        {temporary ? (
          <>
            {message('side-question', 'user', '顺便解释一下：为什么需要独立的请求队列？')}
            {message(
              'side-answer',
              'assistant',
              '独立队列让请求可以分别调度和处理，避免一个长请求阻塞其他请求。这是隔离执行的一种方式。'
            )}
          </>
        ) : (
          <>
            {message(
              'question',
              'user',
              fork ? '在这个分支详细梳理调度策略。' : '整理全双工推理的设计和下一步验证思路。'
            )}
            {message(
              'answer',
              'assistant',
              fork
                ? '我们可以先从输入、调度和输出三个环节入手，分别验证每个环节的行为和性能。这个分支独立记录调度方案。'
                : '建议先明确连续输入与流式输出如何并行，再分析调度策略和资源隔离。最后用相同负载验证端到端延迟与吞吐。'
            )}
          </>
        )}
      </div>
      <div className="px-4 pb-4">
        <NativeChatComposerEditorOwner>
          <RealComposer />
        </NativeChatComposerEditorOwner>
      </div>
    </div>
  )
}

function scene(side: boolean, edit = false) {
  const active = side ? 'home' : 'fork-1'
  return defineFixture({
    ...sidebar,
    width: 1140,
    store: {
      ...sidebar.store,
      activeView: 'terminal',
      activeWorktreeId: workspace,
      activeWorkspaceKey: workspace,
      activeGroupIdByWorktree: { [workspace]: 'fixture-group' },
      unifiedTabsByWorktree: { [workspace]: tabs },
      groupsByWorktree: {
        [workspace]: [
          {
            id: 'fixture-group',
            worktreeId: workspace,
            activeTabId: active,
            tabOrder: tabs.map((tab) => tab.id)
          }
        ]
      }
    },
    render: () => (
      <div className="flex h-[480px] overflow-hidden rounded-md border border-border">
        <div className="w-64 shrink-0 border-r border-sidebar-border bg-sidebar">
          {sidebar.render()}
        </div>
        <div className="min-w-0 flex-1">
          <NativeChatSideChatLayout
            onClose={() => {}}
            side={side ? <Conversation temporary /> : undefined}
          >
            <Conversation fork={!side} />
          </NativeChatSideChatLayout>
        </div>
      </div>
    ),
    interact: async (frame) => {
      await setRendererUiLanguage('zh')
      if (edit) {
        for (let attempt = 0; attempt < 50; attempt++) {
          const trigger = frame.querySelector<HTMLButtonElement>('button[aria-label="编辑分组"]')
          if (trigger) {
            trigger.click()
            return
          }
          await new Promise((resolve) => setTimeout(resolve, 100))
        }
        throw new Error('Group edit trigger unavailable')
      }
    }
  })
}

export const sideChat = scene(true)
export const fork = scene(false)
export const groupEdit = scene(false, true)
export const groupExpanded = defineFixture({
  ...scene(false),
  width: 380,
  render: sidebar.render
})
