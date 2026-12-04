import { session, type BrowserWindow } from 'electron'
import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { DOC_PREVIEW_SCHEME } from '../../shared/document-preview/doc-preview-scheme'
import type { HtmlThumbnailTheme } from '../../shared/html-library/html-library'
import type { HtmlLibraryStore } from './html-library-store'
import { openHiddenHelperWindow } from '../browser/hidden-helper-window'

type RenderThumbnail = (html: string, theme: HtmlThumbnailTheme) => Promise<Buffer>

async function renderThumbnail(html: string, theme: HtmlThumbnailTheme): Promise<Buffer> {
  const partition = session.fromPartition('html-library-thumbnail')
  const url = `${DOC_PREVIEW_SCHEME}://${randomUUID()}/index.html`
  partition.webRequest.onBeforeRequest((request, callback) =>
    callback({ cancel: request.url !== url && !request.url.startsWith('data:') })
  )
  partition.setPermissionRequestHandler((_contents, _permission, callback) => callback(false))
  partition.setPermissionCheckHandler(() => false)
  partition.protocol.handle(DOC_PREVIEW_SCHEME, (request) =>
    request.url === url
      ? new Response(`${html}<style>:root{color-scheme:${theme}}</style>`, {
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'X-DNS-Prefetch-Control': 'off',
            'Content-Security-Policy':
              "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'"
          }
        })
      : new Response(null, { status: 404 })
  )
  let window: BrowserWindow | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    window = openHiddenHelperWindow(partition, {
      width: 1200,
      height: 750,
      useContentSize: true,
      paintWhenInitiallyHidden: true,
      webPreferences: {
        javascript: false,
        backgroundThrottling: false,
        offscreen: true
      }
    })
    const contents = window.webContents
    contents.setWindowOpenHandler(() => ({ action: 'deny' }))
    contents.on('will-navigate', (event) => event.preventDefault())
    contents.on('will-frame-navigate', (event) => event.preventDefault())
    contents.on('will-redirect', (event) => event.preventDefault())
    return await Promise.race([
      (async () => {
        await contents.loadURL(url)
        const image = await contents.capturePage()
        if (image.isEmpty()) {
          throw new Error('Empty HTML thumbnail')
        }
        const scaled = image.resize({ width: 640, height: 400, quality: 'best' })
        const bitmap = scaled.toBitmap()
        const initial = bitmap.readUInt32LE(0)
        let varies = false
        for (let offset = 4; offset < bitmap.length; offset += 4) {
          if (bitmap.readUInt32LE(offset) !== initial) {
            varies = true
            break
          }
        }
        if (!varies) {
          throw new Error('HTML thumbnail has no visible content')
        }
        return scaled.toPNG()
      })(),
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error('HTML thumbnail timed out')), 4000)
      })
    ])
  } finally {
    clearTimeout(timer)
    window?.destroy()
    partition.protocol.unhandle(DOC_PREVIEW_SCHEME)
  }
}

export class HtmlLibraryThumbnailer {
  private tail: Promise<unknown> = Promise.resolve()
  private pending = new Map<string, Promise<string | null>>()

  constructor(
    private readonly library: HtmlLibraryStore,
    private readonly render: RenderThumbnail = renderThumbnail
  ) {}

  read(hash: string, theme: HtmlThumbnailTheme = 'light'): Promise<string | null> {
    if (
      typeof hash !== 'string' ||
      !/^[a-f0-9]{64}$/.test(hash) ||
      (theme !== 'light' && theme !== 'dark')
    ) {
      return Promise.reject(new Error('Invalid thumbnail hash'))
    }
    const key = `${hash}-${theme}`
    const existing = this.pending.get(key)
    if (existing) {
      return existing
    }
    const task = this.tail.then(async () => {
      const { html } = await this.library.read(hash)
      const directory = join(this.library.root, 'thumbnails')
      const path = join(directory, `${key}.png`)
      let bytes: Buffer
      try {
        bytes = await readFile(path)
      } catch (error) {
        if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) {
          throw error
        }
        try {
          bytes = await this.render(html, theme)
          await mkdir(directory, { recursive: true, mode: 0o700 })
          const temporary = join(directory, `.${randomUUID()}.tmp`)
          try {
            await writeFile(temporary, bytes, { mode: 0o600, flag: 'wx' })
            await rename(temporary, path)
          } finally {
            await rm(temporary, { force: true })
          }
        } catch {
          return null
        }
      }
      return `data:image/png;base64,${bytes.toString('base64')}`
    })
    this.pending.set(key, task)
    this.tail = task.catch(() => {})
    void task.finally(() => this.pending.delete(key)).catch(() => {})
    return task
  }
}
