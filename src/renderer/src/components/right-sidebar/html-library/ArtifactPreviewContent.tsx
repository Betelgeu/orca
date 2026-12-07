import { useEffect, useRef, useState, lazy, Suspense } from 'react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Button } from '@/components/ui/button'
import { useTranslate, useIntlLocale } from '@/i18n/use-translate'
import { NativeChatVisualFrame } from '@/components/native-chat/media/visuals/NativeChatVisualFrame'
import type { NativeChatVisualDocument } from '@/components/native-chat/media/visuals/native-chat-visual-read-client'
import {
  revisionCategory,
  type HtmlLibraryApi,
  type HtmlEntry,
  type HtmlRevision
} from '../../../../../shared/html-library/html-library'
import { entryTitle } from './html-library-gallery'
import { artifactCategoryLabel, artifactIcons, downloadLibraryEntry } from './html-library-display'

const PdfViewer = lazy(() => import('@/components/editor/pdf/PdfViewer'))

export function ArtifactPreviewContent({
  entry,
  revision,
  api,
  themePreference,
  reportError
}: {
  entry: HtmlEntry
  revision: HtmlRevision
  api: HtmlLibraryApi
  themePreference: 'light' | 'dark' | 'follow'
  reportError: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const locale = useIntlLocale()
  const hash = revision.hash
  const category = revisionCategory(revision)
  const Icon = artifactIcons[category]
  const theme = useRef<HTMLDivElement>(null)
  const [visual, setVisual] = useState<NativeChatVisualDocument | null>(null)
  const [content, setContent] = useState<Awaited<ReturnType<HtmlLibraryApi['readPreview']>>>(null)
  const [loading, setLoading] = useState(true)
  const [fit, setFit] = useState(true)
  const [dimensions, setDimensions] = useState('')
  useEffect(() => {
    setVisual(null)
    setContent(null)
    setDimensions('')
    setFit(true)
    setLoading(true)
    let alive = true
    const request =
      category === 'html'
        ? api.read(hash).then((doc) => {
            if (alive) {
              setVisual(doc)
            }
          })
        : api.readPreview(hash).then((doc) => {
            if (alive) {
              setContent(doc)
            }
          })
    void request
      .catch(() => {
        if (alive) {
          reportError()
        }
      })
      .finally(() => {
        if (alive) {
          setLoading(false)
        }
      })
    return () => {
      alive = false
    }
  }, [api, hash, category, reportError])
  return (
    <>
      {category !== 'html' && (
        <div className="flex shrink-0 items-center gap-2 border-b px-4 py-2 text-xs text-muted-foreground">
          <Icon className="size-4" />
          <span>
            {artifactCategoryLabel(category, t)} ·{' '}
            {new Intl.NumberFormat(locale, {
              notation: 'compact',
              style: 'unit',
              unit: 'byte'
            }).format(revision.size)}
          </span>
          {dimensions && <span>· {dimensions}</span>}
          {content?.mime.startsWith('image/') && (
            <Button variant="ghost" size="xs" className="ml-auto" onClick={() => setFit(!fit)}>
              {fit ? t('htmlLibrary.actualSize', 'Actual size') : t('htmlLibrary.fit', 'Fit')}
            </Button>
          )}
        </div>
      )}
      <div
        ref={theme}
        data-native-chat-scheme={themePreference === 'follow' ? undefined : themePreference}
        className="native-chat-appearance min-h-0 flex-1 overflow-hidden"
      >
        {visual && (
          <NativeChatVisualFrame
            title={entryTitle(entry)}
            document={visual}
            themeScope={theme}
            fixedViewport
            onRetired={() => {
              setVisual(null)
              reportError()
            }}
          />
        )}
        {category !== 'html' && content?.mime.startsWith('image/') && (
          <div className="scrollbar-sleek flex size-full items-center justify-center overflow-auto p-4">
            <img
              className={
                fit ? 'max-h-full max-w-full object-contain' : 'm-auto max-w-none shrink-0'
              }
              src={`data:${content.mime};base64,${content.content}`}
              alt={entryTitle(entry)}
              onLoad={(event) =>
                setDimensions(
                  `${event.currentTarget.naturalWidth} × ${event.currentTarget.naturalHeight}`
                )
              }
            />
          </div>
        )}
        {content?.mime === 'application/pdf' && (
          <Suspense
            fallback={<p className="p-4 text-xs">{t('htmlLibrary.loading', 'Loading preview…')}</p>}
          >
            <PdfViewer content={content.content} filePath={hash} />
          </Suspense>
        )}
        {content?.mime === 'text/markdown' && (
          <div className="scrollbar-sleek h-full overflow-auto p-6">
            <div className="markdown-body mx-auto max-w-3xl">
              <Markdown
                remarkPlugins={[remarkGfm]}
                components={{
                  img: ({ alt }) => <span>{alt}</span>,
                  a: ({ children }) => <span>{children}</span>
                }}
              >
                {content.content}
              </Markdown>
            </div>
          </div>
        )}
        {content?.mime === 'text/plain' && (
          <pre className="scrollbar-sleek h-full overflow-auto whitespace-pre-wrap break-words p-4 font-mono text-xs">
            {content.content}
          </pre>
        )}
        {!visual && !content && (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
            <Icon className="size-10 text-muted-foreground" />
            <p className="text-sm font-medium">{revision.filename ?? entryTitle(entry)}</p>
            <p className="text-xs text-muted-foreground">
              {loading
                ? t('htmlLibrary.loading', 'Loading preview…')
                : t('htmlLibrary.noPreview', 'No inline preview for this file')}
            </p>
            {!loading && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => downloadLibraryEntry(entry.id, hash, t, reportError)}
              >
                {t('htmlLibrary.download', 'Download')}
              </Button>
            )}
          </div>
        )}
      </div>
    </>
  )
}
