import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { useEffect } from 'react'
import type { Scope } from './html-library-display'

type ViewState = {
  scope: Scope
  query: string
  separated: string[]
  contextWorkspace: string | null
  contextSession?: string
  update: (patch: Partial<Omit<ViewState, 'update'>>) => void
}

export const useHtmlLibraryView = create<ViewState>()(
  persist(
    (set) => ({
      scope: 'workspace',
      query: '',
      separated: [],
      contextWorkspace: null,
      update: (patch) => set(patch)
    }),
    { name: 'orca-html-library-folds', partialize: (state) => ({ separated: state.separated }) }
  )
)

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
        scope: activeSession && !groupId ? 'session' : 'workspace'
      })
    }
  }, [activeSession, contextSession, contextWorkspace, groupId, update, workspace])
  return activeSession ?? (contextWorkspace === workspace ? contextSession : undefined)
}
