import { useEffect, useState } from 'react'
import { FileCode2 } from 'lucide-react'
import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import { useDocumentDarkTheme } from '@/hooks/theme/use-document-dark-theme'
import type { HtmlThumbnailTheme } from '../../../../../shared/html-library/html-library'

const thumbnails = new Map<string, string>()
const pending = new Map<string, Promise<string | null>>()

function loadThumbnail(hash: string, theme: HtmlThumbnailTheme): Promise<string | null> {
  const key = `${hash}-${theme}`
  const cached = thumbnails.get(key)
  if (cached) {
    return Promise.resolve(cached)
  }
  const existing = pending.get(key)
  if (existing) {
    return existing
  }
  const request = window.api.htmlLibrary?.readThumbnail(hash, theme) ?? Promise.resolve(null)
  const task = request
    .then((url) => {
      if (url) {
        thumbnails.set(key, url)
        if (thumbnails.size > 256) {
          const oldest = thumbnails.keys().next().value
          if (oldest !== undefined) {
            thumbnails.delete(oldest)
          }
        }
      }
      return url
    })
    .catch(() => null)
    .finally(() => pending.delete(key))
  pending.set(key, task)
  return task
}

export function HtmlLibraryThumbnail({
  hash,
  className
}: {
  hash: string
  className?: string
}): React.JSX.Element {
  const t = useTranslate()
  const theme = useDocumentDarkTheme() ? 'dark' : 'light'
  const [url, setUrl] = useState<string | null | undefined>(
    () => thumbnails.get(`${hash}-${theme}`) ?? thumbnails.get(`${hash}-light`)
  )
  useEffect(() => {
    let active = true
    void loadThumbnail(hash, theme).then(async (next) => {
      const image = next ?? (theme === 'dark' ? await loadThumbnail(hash, 'light') : null)
      if (active) {
        setUrl(image)
      }
    })
    return () => {
      active = false
    }
  }, [hash, theme])
  return (
    <div
      className={cn(
        'relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden rounded-xl border bg-muted/50',
        className
      )}
    >
      {url ? (
        <img
          src={url}
          alt=""
          draggable={false}
          className="absolute inset-0 size-full object-cover object-top animate-in fade-in motion-reduce:animate-none"
        />
      ) : url === null ? (
        <div className="flex flex-col items-center gap-1 text-2xs text-muted-foreground">
          <FileCode2 className="size-5" />
          {t('htmlLibrary.thumbnailUnavailable', 'Preview unavailable')}
        </div>
      ) : (
        <div
          className="w-3/4 space-y-2 motion-safe:animate-pulse"
          aria-label={t('htmlLibrary.thumbnailLoading', 'Generating preview')}
        >
          <div className="h-2 w-2/3 rounded-full bg-muted-foreground/20" />
          <div className="h-1.5 w-full rounded-full bg-muted-foreground/10" />
          <div className="h-1.5 w-4/5 rounded-full bg-muted-foreground/10" />
          <div className="mt-3 h-8 w-full rounded-md bg-muted-foreground/10" />
        </div>
      )}
    </div>
  )
}
