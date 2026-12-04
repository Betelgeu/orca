import { join } from 'node:path'
import { HtmlLibraryStore } from './html-library-store'

let library: HtmlLibraryStore | undefined

export function initializeHtmlLibrary(profileDirectory: string): void {
  library ??= new HtmlLibraryStore(join(profileDirectory, 'html-library'))
}

export function getHtmlLibrary(): HtmlLibraryStore {
  if (!library) {
    throw new Error('HTML library profile is not initialized')
  }
  return library
}
