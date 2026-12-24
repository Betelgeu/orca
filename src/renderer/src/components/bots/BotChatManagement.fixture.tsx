import { defineFixture } from '../../component-fixtures/component-fixture'
import { BotPanelFrame } from '../../component-fixtures/BotPanelFrame'
import {
  botPanelPage,
  fixtureChat,
  fixtureCos,
  stubBotPanel
} from '../../component-fixtures/fixture-bot-panel'
import { ConfirmationDialogProvider } from '../dismiss/confirmation/confirmation-dialog'
import { SidebarBotsSection } from './SidebarBotsSection'
import { getDefaultSettings } from '../../../../shared/orca-profiles/constants'
import { setRendererUiLanguage } from '@/i18n/i18n'
import type { Bot } from '../../../../shared/bot-types'

const bot: Bot = {
  ...fixtureCos,
  name: '工程助手',
  chatPresentation: {
    kernel: { icon: 'cpu', pinned: true },
    release: { icon: 'rocket', pinned: true }
  }
}
const now = Date.now()
const chats = [
  fixtureChat('chat-cos', '主聊天', {
    origin: 'home',
    tab: true,
    lastActiveAt: now - 120_000,
    preview: '今天的任务已完成同步。'
  }),
  fixtureChat('kernel', '推理算子性能分析', {
    tab: true,
    lastActiveAt: now - 180_000,
    preview: '已完成两组基准测试。'
  }),
  fixtureChat('release', '发布流程优化', {
    tab: true,
    lastActiveAt: now - 300_000,
    preview: '等待下一轮验证。'
  }),
  fixtureChat('active', '长任务运行监控', {
    tab: true,
    live: 'replying',
    lastActiveAt: now,
    preview: '正在检查测试结果。'
  }),
  fixtureChat('notes', '临时讨论记录', {
    tab: true,
    lastActiveAt: now - 60_000,
    preview: '记录已整理。'
  })
]
const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

function managementFixture(
  pinnedOnly: boolean,
  action?: 'menu' | 'picker' | 'clear' | 'config' | 'fork-expanded' | 'fork-collapsed'
) {
  const forks = action === 'fork-expanded' || action === 'fork-collapsed'
  return defineFixture({
    width: 920,
    store: {
      ...botPanelPage(true, null),
      rightSidebarTab: 'bot-chats',
      settings: { ...getDefaultSettings('/fixture'), uiLanguage: 'zh' }
    },
    setup: () => {
      stubBotPanel(
        { workers: [], inProgress: [], completed: [], automations: [], waits: [] },
        { ...bot, onlyShowPinnedChats: pinnedOnly },
        forks
          ? [
              chats[0]!,
              { ...chats[1]!, forkSourceId: 'chat-cos' },
              { ...chats[3]!, forkSourceId: 'chat-cos' },
              { ...chats[4]!, forkSourceId: 'chat-cos' }
            ]
          : chats
      )()
      const runtime = window.api.runtime
      const call = runtime.call.bind(runtime)
      Reflect.set(window.api, 'runtime', {
        ...runtime,
        call: async (request: Parameters<typeof call>[0]) =>
          request.method === 'pairedServerAsks.list'
            ? { ok: true, result: { cards: [] } }
            : call(request)
      })
    },
    render: () => (
      <div className="flex items-start gap-4">
        <div className="w-[340px] shrink-0 bg-sidebar py-2 text-sidebar-foreground">
          <ConfirmationDialogProvider>
            <SidebarBotsSection onOpenBot={() => {}} />
          </ConfirmationDialogProvider>
        </div>
        <div className="min-w-0 flex-1">
          <BotPanelFrame />
        </div>
      </div>
    ),
    interact: async (frame) => {
      await setRendererUiLanguage('zh')
      await pause(500)
      if (forks) {
        const toggle = frame.querySelector<HTMLButtonElement>('button[aria-label="2 个子项"]')
        if (toggle && toggle.getAttribute('aria-expanded') !== String(action === 'fork-expanded')) {
          toggle.click()
        }
      } else if (action === 'clear') {
        frame.querySelector<HTMLButtonElement>('button[aria-label="清空未置顶会话"]')?.click()
      } else if (action === 'config') {
        frame
          .querySelector('[data-bot-sidebar-entry] [data-slot="context-menu-trigger"]')
          ?.dispatchEvent(
            new MouseEvent('contextmenu', { bubbles: true, button: 2, clientX: 115, clientY: 60 })
          )
      } else if (action === 'menu' || action === 'picker') {
        const buttons = frame.querySelectorAll<HTMLButtonElement>('button[aria-label="聊天操作"]')
        Array.from(buttons)
          .at(-4)
          ?.dispatchEvent(
            new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerType: 'mouse' })
          )
        if (action === 'picker') {
          await pause(300)
          const item = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
            (entry) => entry.textContent?.trim() === '更改图标'
          )
          item?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
        }
      }
      await pause(350)
    }
  })
}

export const management = managementFixture(false)
export const menu = managementFixture(false, 'menu')
export const picker = managementFixture(false, 'picker')
export const clear = managementFixture(false, 'clear')
export const pinnedOnly = managementFixture(true)
export const config = managementFixture(true, 'config')
export const forksExpanded = managementFixture(false, 'fork-expanded')
export const forksCollapsed = managementFixture(false, 'fork-collapsed')
