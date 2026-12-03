import type { Translate } from '@/i18n/use-translate'

export type AccountsSubPage = 'antigravity-powertools'

export const ACCOUNTS_AGY_POWERTOOLS_SECTION_ID = 'accounts-antigravity-powertools'

export function getAccountsSubPageTitle(page: AccountsSubPage, t: Translate): string {
  switch (page) {
    case 'antigravity-powertools':
      return t('agyPowertools.subpage.breadcrumb', 'Antigravity · AGY Powertools')
  }
}

export function resolveAccountsSubPage(sectionId?: string): AccountsSubPage | null {
  return sectionId === ACCOUNTS_AGY_POWERTOOLS_SECTION_ID ? 'antigravity-powertools' : null
}
