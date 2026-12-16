import { useTranslate } from '@/i18n/use-translate'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { useWorkspaceOwnedByLocalDesktop } from '@/lib/workspace/ownership/use-workspace-owned-by-local-desktop'
import { isWebClientLocation } from '@/app-shell/platform/web-client-location'
import HtmlLibraryWorkspacePanel from './HtmlLibraryWorkspacePanel'

export default function HtmlLibraryPanel({
  history = false
}: {
  history?: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const worktreeId = useAppStoreKey('activeWorktreeId')
  const allowed = useWorkspaceOwnedByLocalDesktop(isWebClientLocation() ? null : worktreeId)
  if (!allowed) {
    return (
      <div className="p-4 text-xs text-muted-foreground">
        {t('htmlLibrary.unavailable', 'Artifact library is available on the desktop host.')}
      </div>
    )
  }
  return <HtmlLibraryWorkspacePanel history={history} />
}
