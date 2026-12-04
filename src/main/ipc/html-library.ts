import { app, dialog, ipcMain, shell } from 'electron'
import { LOCAL_EXECUTION_HOST_ID } from '../../shared/execution-host/execution-host'
import type { HtmlLibraryAction, HtmlLibraryContext } from '../../shared/html-library/html-library'
import { getHtmlLibrary } from '../html-library/html-library-profile'
import { HtmlLibraryCapture } from '../html-library/html-library-capture'
import { HtmlLibraryOrganizer } from '../html-library/html-library-organizer'
import { isTrustedBrowserRenderer } from './browser/browser-renderer-trust'

export function registerHtmlLibraryHandlers(): void {
  const library = getHtmlLibrary()
  const capture = new HtmlLibraryCapture(library)
  const stopCapture = capture.start()
  const organizer = new HtmlLibraryOrganizer(library)
  const timer = setInterval(() => void organizer.run().catch(() => {}), 90_000)
  timer.unref()
  app.once('will-quit', () => {
    stopCapture()
    clearInterval(timer)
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
          properties: ['openFile', 'multiSelections'],
          filters: [{ name: 'HTML', extensions: ['html'] }]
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
        void organizer.run().catch(() => {})
      } else {
        organizer.cancel()
      }
    }
    return list()
  })
  handle('read', (hash: string) => library.read(hash))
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
      void organizer.run(true).catch(() => {})
    }
    return list()
  })
}
