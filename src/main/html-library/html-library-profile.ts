import { join } from 'node:path'
import {
  getProfileUserDataPath,
  getOrcaProfileDirectory
} from '../orca-profiles/profile-storage-paths'
import { getActiveProfileStateLocation } from '../persistence/profile-state/offline-access/profile-state-active-location'
import { HtmlLibraryStore } from './html-library-store'

let library: HtmlLibraryStore | undefined

export function getHtmlLibrary(): HtmlLibraryStore {
  if (!library) {
    const userData = getProfileUserDataPath()
    const profile = getActiveProfileStateLocation(userData)
    library = new HtmlLibraryStore(
      join(
        profile ? getOrcaProfileDirectory(profile.profileId, userData) : userData,
        'html-library'
      )
    )
  }
  return library
}
