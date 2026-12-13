import type { RuntimeClientTarget } from '../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import { resolveAccountsSubPage, type AccountsSubPage } from '../accounts/accounts-sub-pages'
import { resolveGeneralSubPage, type GeneralSubPage } from '../general/general-sub-pages'
import type { SettingsNavigationTarget } from './settings-navigation-types'
import {
  mcpServerSubPageFromNavigation,
  type McpServerSubPage
} from '../mcp-servers/mcp-server-sub-page'
import {
  resolveProjectSubPage,
  type ProjectSettingsSubpage
} from '../repository/project/ProjectSettingsHub'

export function applySettingsTargetSubPage(
  target: Pick<SettingsNavigationTarget, 'pane' | 'sectionId' | 'hostScope' | 'intent'>,
  defaultHostTarget: RuntimeClientTarget,
  setters: {
    setGeneralSubPage: (page: GeneralSubPage | null) => void
    setAccountsSubPage: (page: AccountsSubPage | null) => void
    setMcpServerSubPage: (page: McpServerSubPage | null) => void
    setProjectSubPage: (page: ProjectSettingsSubpage | null) => void
  }
): void {
  const sectionId = target.sectionId ?? undefined
  if (target.pane === 'repo') {
    setters.setProjectSubPage(resolveProjectSubPage(sectionId))
  }
  if (target.pane === 'general') {
    setters.setGeneralSubPage(resolveGeneralSubPage(sectionId))
  }
  if (target.pane === 'accounts') {
    setters.setAccountsSubPage(resolveAccountsSubPage(sectionId))
  }
  if (target.pane === 'mcp-servers') {
    setters.setMcpServerSubPage(mcpServerSubPageFromNavigation(target, defaultHostTarget))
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
