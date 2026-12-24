import { ipcRenderer } from 'electron'
import type { HtmlLibraryApi } from '../../../shared/html-library/html-library'

export const htmlLibraryApi: HtmlLibraryApi = {
  list: () => ipcRenderer.invoke('htmlLibrary:list'),
  import: (context, paths) => ipcRenderer.invoke('htmlLibrary:import', context, paths),
  addDirectory: () => ipcRenderer.invoke('htmlLibrary:addDirectory'),
  action: (action) => ipcRenderer.invoke('htmlLibrary:action', action),
  read: (hash) => ipcRenderer.invoke('htmlLibrary:read', hash),
  readPreview: (hash) => ipcRenderer.invoke('htmlLibrary:readPreview', hash),
  reveal: (hash) => ipcRenderer.invoke('htmlLibrary:reveal', hash),
  download: (id, hash) => ipcRenderer.invoke('htmlLibrary:download', id, hash),
  readThumbnail: (hash, theme) => ipcRenderer.invoke('htmlLibrary:readThumbnail', hash, theme),
  onChanged: (listener) => {
    const handler = (): void => listener()
    ipcRenderer.on('htmlLibrary:changed', handler)
    return () => ipcRenderer.removeListener('htmlLibrary:changed', handler)
  },
  openSource: (id, hash, sourceIndex) =>
    ipcRenderer.invoke('htmlLibrary:openSource', id, hash, sourceIndex),
  openExternal: (hash) => ipcRenderer.invoke('htmlLibrary:openExternal', hash),
  organize: () => ipcRenderer.invoke('htmlLibrary:organize')
}
