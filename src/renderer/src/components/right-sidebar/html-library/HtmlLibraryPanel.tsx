import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store'
import { resolveOwner } from '@/lib/workspace/ownership/resolve-owner'
import { isWebClientLocation } from '@/app-shell/platform/web-client-location'
import HtmlLibraryWorkspacePanel from './HtmlLibraryWorkspacePanel'

export default function HtmlLibraryPanel({
  history = false
}: {
  history?: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const allowed = useAppStore((state) => {
    if (!state.activeWorktreeId) {
      return false
    }
    const match = resolveOwner(state, { workspaceId: state.activeWorktreeId })
    return (
      match.kind === 'resolved' &&
      match.owner.endpoint.kind === 'self' &&
      match.owner.at === 'local'
    )
  })
  if (!allowed || isWebClientLocation()) {
    return (
      <div className="p-4 text-xs text-muted-foreground">
        {t('htmlLibrary.unavailable', 'Artifact library is available on the desktop host.')}
      </div>
    )
  }
  return <HtmlLibraryWorkspacePanel history={history} />
}
