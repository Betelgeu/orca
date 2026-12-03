import { translate } from '@/i18n/i18n'
import { runtimeTargetEnvironmentId } from '@/runtime/rpc/targets/runtime-client-target'
import type { RuntimeClientTarget } from '../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import { resolveAccountsSubPage, type AccountsSubPage } from '../accounts/accounts-sub-pages'
import { resolveGeneralSubPage, type GeneralSubPage } from '../general/general-sub-pages'
import type { McpServerSubPage } from '../mcp-servers/mcp-server-sub-page'

export function applySettingsTargetSubPage(
  target: {
    pane?: string | null
    sectionId?: string | null
    hostScope?: RuntimeClientTarget | null
  },
  defaultHostTarget: RuntimeClientTarget,
  setters: {
    setGeneralSubPage: (page: GeneralSubPage | null) => void
    setAccountsSubPage: (page: AccountsSubPage | null) => void
    setMcpServerSubPage: (page: McpServerSubPage | null) => void
  }
): void {
  const sectionId = target.sectionId ?? undefined
  if (target.pane === 'general') {
    setters.setGeneralSubPage(resolveGeneralSubPage(sectionId))
  }
  if (target.pane === 'accounts') {
    setters.setAccountsSubPage(resolveAccountsSubPage(sectionId))
  }
  if (target.pane === 'mcp-servers') {
    const serverId = sectionId
    const host = target.hostScope ?? defaultHostTarget
    setters.setMcpServerSubPage(
      serverId
        ? {
            id: serverId,
            title: translate('settings.mcpServers.serverFallbackTitle', 'MCP server'),
            host: runtimeTargetEnvironmentId(host)
          }
        : null
    )
  }
}

export function needsSettingsSubPageActivation(
  model: {
    activeSectionId: string
    generalSubPage: GeneralSubPage | null
    accountsSubPage: AccountsSubPage | null
    setGeneralSubPage: (page: GeneralSubPage | null) => void
    setAccountsSubPage: (page: AccountsSubPage | null) => void
    setActiveSectionId: (sectionId: string) => void
  },
  pendingNavSectionId: string,
  scrollTargetId: string
): boolean {
  const requestedGeneral = resolveGeneralSubPage(scrollTargetId)
  const requestedAccounts = resolveAccountsSubPage(scrollTargetId)
  const needsChange =
    model.activeSectionId !== pendingNavSectionId ||
    (pendingNavSectionId === 'general' && model.generalSubPage !== requestedGeneral) ||
    (pendingNavSectionId === 'accounts' && model.accountsSubPage !== requestedAccounts)
  if (!needsChange) {
    return false
  }
  if (pendingNavSectionId === 'general') {
    model.setGeneralSubPage(requestedGeneral)
  }
  if (pendingNavSectionId === 'accounts') {
    model.setAccountsSubPage(requestedAccounts)
  }
  model.setActiveSectionId(pendingNavSectionId)
  return true
}
