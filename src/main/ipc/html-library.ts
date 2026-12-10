import { app, BrowserWindow, dialog, ipcMain, shell, webContents } from 'electron'
import { writeFile } from 'node:fs/promises'
import { LOCAL_EXECUTION_HOST_ID } from '../../shared/execution-host/execution-host'
import type {
  HtmlLibraryAction,
  HtmlLibraryContext,
  HtmlThumbnailTheme
} from '../../shared/html-library/html-library'
import { getHtmlLibrary } from '../html-library/html-library-profile'
import { HtmlLibraryCapture } from '../html-library/html-library-capture'
import { HtmlLibraryOrganizer } from '../html-library/html-library-organizer'
import { HtmlLibraryThumbnailer } from '../html-library/html-library-thumbnailer'
import { isTrustedBrowserRenderer } from './browser/browser-renderer-trust'

let registered = false

export function registerHtmlLibraryHandlers(): void {
  if (registered) {
    return
  }
  const library = getHtmlLibrary()
  const capture = new HtmlLibraryCapture(library)
  const stopCapture = capture.start()
  const organizer = new HtmlLibraryOrganizer(library)
  const thumbnails = new HtmlLibraryThumbnailer(library)
  const notify = (): void => {
    for (const contents of webContents.getAllWebContents()) {
      if (isTrustedBrowserRenderer(contents)) {
        contents.send('htmlLibrary:changed')
      }
    }
  }
  const unsubscribe = library.onChanged((hashes) => {
    notify()
    for (const hash of hashes) {
      void thumbnails
        .read(hash)
        .then(notify)
        .catch(() => {})
    }
    if (hashes.length) {
      void organizer
        .run()
        .then(notify)
        .catch(() => {})
    }
  })
  void organizer
    .run()
    .then(notify)
    .catch(() => {})
  app.once('will-quit', () => {
    stopCapture()
    unsubscribe()
    organizer.cancel()
  })

  function handle<T extends unknown[], R>(method: string, fn: (...args: T) => Promise<R>): void {
    ipcMain.handle(`htmlLibrary:${method}`, (event, ...args: T) => {
      if (!isTrustedBrowserRenderer(event.sender) || event.senderFrame !== event.sender.mainFrame) {
        throw new Error('Untrusted HTML library request')
      }
      return fn(...args)
    })
  }
  const list = async () => ({ ...(await library.list()), organizing: organizer.isRunning() })
  handle('list', list)
  handle('import', async (context: HtmlLibraryContext, paths?: string[]) => {
    const selected =
      paths ??
      (
        await dialog.showOpenDialog({
          properties: ['openFile', 'multiSelections']
        })
      ).filePaths
    for (const path of selected.slice(0, 100)) {
      await library.capture({
        host: LOCAL_EXECUTION_HOST_ID,
        path,
        kind: 'manual',
        workspaceId: context.workspaceId,
        sessionId: context.sessionId,
        observedAt: Date.now()
      })
    }
    return list()
  })
  handle('addDirectory', async () => {
    const { filePaths } = await dialog.showOpenDialog({ properties: ['openDirectory'] })
    if (filePaths[0]) {
      await library.addDirectory(filePaths[0])
      await capture.scanDirectories()
    }
    return list()
  })
  handle('action', async (action: HtmlLibraryAction) => {
    await library.action(action)
    if (action.kind === 'autoOrganize') {
      if (action.enabled) {
        void organizer
          .run()
          .then(notify)
          .catch(() => {})
      } else {
        organizer.cancel()
      }
    }
    return list()
  })
  handle('read', (hash: string) => library.read(hash))
  handle('readPreview', (hash: string) => library.readPreview(hash))
  handle('reveal', async (hash: string) => shell.showItemInFolder(await library.snapshotPath(hash)))
  ipcMain.handle('htmlLibrary:download', async (event, id: string, hash?: string) => {
    if (!isTrustedBrowserRenderer(event.sender) || event.senderFrame !== event.sender.mainFrame) {
      throw new Error('Untrusted HTML library request')
    }
    const { bytes, filename } = await library.downloadSnapshot(id, hash)
    const parent = BrowserWindow.fromWebContents(event.sender)
    const options = { defaultPath: filename }
    const { canceled, filePath } = parent
      ? await dialog.showSaveDialog(parent, options)
      : await dialog.showSaveDialog(options)
    if (canceled || !filePath) {
      return false
    }
    await writeFile(filePath, bytes)
    return true
  })
  handle('readThumbnail', (hash: string, theme?: HtmlThumbnailTheme) =>
    thumbnails.read(hash, theme)
  )
  handle('openSource', async (id: string, hash: string, sourceIndex: number = 0) => {
    const source = (await library.list()).entries
      .find((e) => e.id === id)
      ?.revisions.find((r) => r.hash === hash)?.sources[sourceIndex]
    if (source?.host === LOCAL_EXECUTION_HOST_ID) {
      const error = await shell.openPath(source.path)
      if (error) {
        throw new Error(error)
      }
    }
  })
  handle('openExternal', async (hash: string) => {
    const { path } = await library.read(hash)
    const error = await shell.openPath(path)
    if (error) {
      throw new Error(error)
    }
  })
  handle('organize', async () => {
    if (organizer.isRunning()) {
      organizer.cancel()
    } else {
      void organizer
        .run(true)
        .then(notify)
        .catch(() => {})
    }
    return list()
  })
  registered = true
}
