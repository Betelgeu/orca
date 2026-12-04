import { ipcRenderer } from 'electron'
import type { HtmlLibraryApi } from '../../../shared/html-library/html-library'

export const htmlLibraryApi: HtmlLibraryApi = {
  list: () => ipcRenderer.invoke('htmlLibrary:list'),
  import: (context, paths) => ipcRenderer.invoke('htmlLibrary:import', context, paths),
  addDirectory: () => ipcRenderer.invoke('htmlLibrary:addDirectory'),
  action: (action) => ipcRenderer.invoke('htmlLibrary:action', action),
  read: (hash) => ipcRenderer.invoke('htmlLibrary:read', hash),
  openSource: (id, hash, sourceIndex) =>
    ipcRenderer.invoke('htmlLibrary:openSource', id, hash, sourceIndex),
  openExternal: (hash) => ipcRenderer.invoke('htmlLibrary:openExternal', hash),
  organize: () => ipcRenderer.invoke('htmlLibrary:organize')
}
