import type { ReactNode } from 'react'
import { MessageCirclePlus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'

export function NativeChatSideChatLayout({
  children,
  side,
  onClose
}: {
  children: ReactNode
  side?: ReactNode
  onClose: () => void
}) {
  const t = useTranslate()
  return (
    <div className="flex h-full min-h-0 w-full min-w-0">
      <div className="flex min-w-0 flex-1">{children}</div>
      {side ? (
        <section className="flex h-full min-h-0 min-w-0 flex-1 flex-col border-l border-border bg-background">
          <header className="flex h-10 shrink-0 items-center border-b border-border px-2">
            <div className="flex h-pill min-w-0 items-center gap-2 rounded-md bg-accent px-2 text-xs font-medium text-foreground">
              <MessageCirclePlus className="size-3.5 shrink-0" />
              <span className="truncate">
                {t('components.native-chat.sideChat.title', 'Side chat')}
              </span>
              <Button
                size="icon-xs"
                variant="ghost"
                aria-label={t('components.native-chat.sideChat.close', 'Close side chat')}
                onClick={onClose}
              >
                <X className="size-3.5" />
              </Button>
            </div>
          </header>
          <div className="relative flex min-h-0 min-w-0 flex-1">{side}</div>
        </section>
      ) : null}
    </div>
  )
}
