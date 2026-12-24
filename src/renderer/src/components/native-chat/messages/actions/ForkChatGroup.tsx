import { Children, useSyncExternalStore, type ReactNode } from 'react'
import { WorktreeLineageToggle } from '@/components/sidebar/workspace-card/identity/WorktreeLineageToggle'
import { LineageGuides } from '@/components/sidebar/worktree-list/rows/lineage-guides'
import { useTranslate } from '@/i18n/use-translate'
import {
  decodeForkGroupPreferences,
  type ForkGroupSettings
} from '../../../../../../shared/native-chat/fork-chat-group-preferences'

const DEFAULT: ForkGroupSettings = { name: '', color: 'blue', collapsed: false }
const STORAGE_KEY = 'orca.fork-chat-groups.v1'
const changed = new EventTarget()
let saved: Record<string, ForkGroupSettings> | undefined

function settings(): Record<string, ForkGroupSettings> {
  if (saved) {
    return saved
  }
  saved = {}
  try {
    saved = decodeForkGroupPreferences(localStorage.getItem(STORAGE_KEY))
  } catch {
    // A missing or unreadable preference never hides conversations.
  }
  return saved
}

function subscribe(listener: () => void): () => void {
  changed.addEventListener('change', listener)
  return () => changed.removeEventListener('change', listener)
}

function write(key: string, next: ForkGroupSettings): void {
  saved = { ...settings(), [key]: next }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved))
  } catch {
    // The in-memory preference still applies for this window.
  }
  changed.dispatchEvent(new Event('change'))
}

export function ForkChatGroup({
  groupKey,
  root,
  children,
  compact = false
}: {
  groupKey: string
  root: ReactNode
  children: ReactNode[]
  compact?: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const current = useSyncExternalStore(
    subscribe,
    () => settings()[groupKey] ?? DEFAULT,
    () => DEFAULT
  )
  const count = children.length
  const label = t('auto.components.sidebar.WorktreeList.childCount', '{{count}} children', {
    count,
    defaultValue_one: '{{count}} child'
  })
  const x = compact ? 12 : 16
  const to = x + 12
  return (
    <div className="min-w-0">
      {root}
      <div className="relative flow-root pb-1" style={{ paddingLeft: to }}>
        {!current.collapsed ? (
          <LineageGuides
            guides={{ rails: { x, next: null }, branch: null, stem: null }}
            before={0}
            hidden={false}
          />
        ) : null}
        <WorktreeLineageToggle
          collapsed={current.collapsed}
          count={count}
          label={label}
          ariaLabel={label}
          onToggle={() => write(groupKey, { ...current, collapsed: !current.collapsed })}
        />
      </div>
      {!current.collapsed ? (
        <div className="flex min-w-0 flex-col">
          {Children.map(children, (child, index) => (
            <div className="relative min-w-0" style={{ paddingLeft: to }}>
              <LineageGuides
                guides={{ rails: null, branch: { x, to, last: index === count - 1 }, stem: null }}
                before={compact ? -4 : 0}
                hidden={false}
              />
              {child}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}
