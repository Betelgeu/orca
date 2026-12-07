import { useState, useSyncExternalStore, type ReactNode } from 'react'
import { ChevronDown, ChevronRight, Pencil, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import {
  decodeForkGroupPreferences,
  FORK_GROUP_COLORS,
  type ForkGroupSettings
} from '../../../../../../shared/native-chat/fork-chat-group-preferences'

const COLORS = {
  blue: 'bg-blue-600 dark:bg-blue-500',
  purple: 'bg-purple-600 dark:bg-purple-500',
  green: 'bg-green-700 dark:bg-green-600',
  amber: 'bg-amber-700 dark:bg-amber-600',
  red: 'bg-red-600 dark:bg-red-500',
  gray: 'bg-gray-600 dark:bg-gray-500'
} as const
type GroupSettings = ForkGroupSettings
const DEFAULT: GroupSettings = { name: '', color: 'blue', collapsed: false }
const STORAGE_KEY = 'orca.fork-chat-groups.v1'
const changed = new EventTarget()
let saved: Record<string, GroupSettings> | undefined

function settings(): Record<string, GroupSettings> {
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

function write(key: string, next: GroupSettings): void {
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
  title,
  count,
  children,
  onFork
}: {
  groupKey: string
  title: string
  count: number
  children: ReactNode
  onFork: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const colorLabels = {
    blue: t('components.native-chat.forkGroup.colors.blue', 'Blue'),
    purple: t('components.native-chat.forkGroup.colors.purple', 'Purple'),
    green: t('components.native-chat.forkGroup.colors.green', 'Green'),
    amber: t('components.native-chat.forkGroup.colors.amber', 'Amber'),
    red: t('components.native-chat.forkGroup.colors.red', 'Red'),
    gray: t('components.native-chat.forkGroup.colors.gray', 'Gray')
  }
  const current = useSyncExternalStore(
    subscribe,
    () => settings()[groupKey] ?? DEFAULT,
    () => DEFAULT
  )
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState('')
  const label = current.name || title
  const color = COLORS[current.color]
  const forkLabel = t('components.native-chat.forkGroup.newFork', 'New fork in group')
  const editLabel = t('components.native-chat.forkGroup.edit', 'Edit group')
  const commit = (): void => {
    write(groupKey, { ...current, name: name.trim() })
    setEditing(false)
  }
  return (
    <div className="min-w-0 py-0.5">
      <div className="flex min-w-0 items-center gap-0.5 px-0.5">
        <button
          type="button"
          aria-expanded={!current.collapsed}
          className={cn(
            'flex h-6 min-w-0 items-center gap-1 rounded-md px-1.5 text-xs font-medium text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            color
          )}
          onClick={() => write(groupKey, { ...current, collapsed: !current.collapsed })}
        >
          {current.collapsed ? (
            <ChevronRight className="size-3" />
          ) : (
            <ChevronDown className="size-3" />
          )}
          <span className="truncate">{label}</span>
          {current.collapsed ? <span className="shrink-0 opacity-80">{count}</span> : null}
        </button>
        <span className="flex-1" />
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon-xs" aria-label={forkLabel} onClick={onFork}>
              <Plus className="size-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>{forkLabel}</TooltipContent>
        </Tooltip>
        <Popover
          open={editing}
          onOpenChange={(open) => {
            if (open) {
              setName(current.name || title)
            }
            setEditing(open)
          }}
        >
          <Tooltip>
            <TooltipTrigger asChild>
              <PopoverTrigger asChild>
                <Button variant="ghost" size="icon-xs" aria-label={editLabel}>
                  <Pencil className="size-3.5" />
                </Button>
              </PopoverTrigger>
            </TooltipTrigger>
            <TooltipContent>{editLabel}</TooltipContent>
          </Tooltip>
          <PopoverContent align="start" className="w-56">
            <form
              className="space-y-2 p-3"
              onSubmit={(event) => {
                event.preventDefault()
                commit()
              }}
            >
              <label className="block text-xs font-medium">
                {t('components.native-chat.forkGroup.name', 'Group name')}
                <Input
                  className="mt-1 h-7"
                  value={name}
                  maxLength={80}
                  onChange={(event) => setName(event.target.value)}
                />
              </label>
              <div className="text-xs font-medium">
                {t('components.native-chat.forkGroup.color', 'Group color')}
              </div>
              <div className="flex items-center gap-2">
                {FORK_GROUP_COLORS.map((choice) => (
                  <button
                    key={choice}
                    type="button"
                    aria-label={colorLabels[choice]}
                    aria-pressed={choice === current.color}
                    className={cn(
                      'size-5 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      COLORS[choice],
                      choice === current.color &&
                        'ring-2 ring-ring ring-offset-2 ring-offset-popover'
                    )}
                    onClick={() => write(groupKey, { ...current, color: choice })}
                  />
                ))}
              </div>
              <Button size="sm" type="submit" className="w-full">
                {t('components.native-chat.forkGroup.done', 'Done')}
              </Button>
            </form>
          </PopoverContent>
        </Popover>
      </div>
      {!current.collapsed ? (
        <div className="relative mt-1 flex min-w-0 flex-col gap-0.5 pl-2">
          <span aria-hidden className={cn('absolute inset-y-0 left-0 w-0.5 rounded-full', color)} />
          {children}
        </div>
      ) : null}
    </div>
  )
}
