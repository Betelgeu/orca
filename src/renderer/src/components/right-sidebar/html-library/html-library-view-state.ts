import { create } from 'zustand'
import { useEffect } from 'react'
import type { Scope } from './html-library-display'

type ViewState = {
  scope: Scope
  query: string
  sourceFilter: string
  tagFilter: string
  groupFilter: string
  gallery: boolean
  contextWorkspace: string | null
  contextSession?: string
  selectionMode: boolean
  selectedIds: string[]
  update: (patch: Partial<Omit<ViewState, 'update'>>) => void
}

export const useHtmlLibraryView = create<ViewState>((set) => ({
  scope: 'workspace',
  query: '',
  sourceFilter: '',
  tagFilter: '',
  groupFilter: '',
  gallery: true,
  contextWorkspace: null,
  selectionMode: false,
  selectedIds: [],
  update: (patch) => set(patch)
}))

export function useHtmlLibrarySession(
  workspace: string | null,
  activeSession: string | undefined,
  groupId: string | undefined
): string | undefined {
  const contextWorkspace = useHtmlLibraryView((state) => state.contextWorkspace)
  const contextSession = useHtmlLibraryView((state) => state.contextSession)
  const update = useHtmlLibraryView((state) => state.update)
  useEffect(() => {
    if (workspace !== contextWorkspace || (activeSession && activeSession !== contextSession)) {
      update({
        contextWorkspace: workspace,
        contextSession: activeSession,
        scope: activeSession && !groupId ? 'session' : 'workspace',
        selectedIds: [],
        selectionMode: false
      })
    }
  }, [activeSession, contextSession, contextWorkspace, groupId, update, workspace])
  return activeSession ?? (contextWorkspace === workspace ? contextSession : undefined)
}
