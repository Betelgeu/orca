import { useAppStoreFieldsWhen } from '@/store/use-app-store-keys'
import { resolveOwner } from './resolve-owner'
import { workspaceOwnerKeys } from './worktree-runtime-owner-state'

export function useWorkspaceOwnedByLocalDesktop(workspaceId: string | null | undefined): boolean {
  return useAppStoreFieldsWhen(
    Boolean(workspaceId),
    workspaceOwnerKeys,
    (state) => {
      if (!workspaceId) {
        return false
      }
      const match = resolveOwner(state, { workspaceId })
      return (
        match.kind === 'resolved' &&
        match.owner.endpoint.kind === 'self' &&
        match.owner.at === 'local'
      )
    },
    false
  )
}
