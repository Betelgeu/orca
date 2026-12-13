import { ChevronLeft } from 'lucide-react'
import { AgentIcon } from '@/components/agent/icons/AgentIcon'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import { AgyPowertoolsSettingsPane } from '../../agy-powertools/AgyPowertoolsSettingsPane'
import { ACCOUNTS_AGY_POWERTOOLS_SECTION_ID } from '../accounts-sub-pages'
import { SettingsNavigationRow } from '../../form-controls/SettingsNavigationRow'

export function AntigravityPowertoolsEntry({ onOpen }: { onOpen: () => void }): React.JSX.Element {
  const t = useTranslate()
  return (
    <div id={ACCOUNTS_AGY_POWERTOOLS_SECTION_ID} data-testid="accounts-antigravity-open-powertools">
      <SettingsNavigationRow
        title={t('agyPowertools.subpage.entryTitle', 'AGY Powertools & Analytics')}
        description={t(
          'agyPowertools.subpage.entryDesc',
          'Weekly quota analytics, 53-week heatmap, context telemetry, floating Task HUD, Beta controls, and working glow.'
        )}
        onClick={onOpen}
      />
    </div>
  )
}

export function AntigravityPowertoolsSubPage({
  onBack
}: {
  onBack?: () => void
}): React.JSX.Element {
  const t = useTranslate()

  return (
    <div
      id={ACCOUNTS_AGY_POWERTOOLS_SECTION_ID}
      data-testid="accounts-antigravity-powertools-subpage"
      className="space-y-6"
    >
      <div className="space-y-3">
        {onBack ? (
          <Button
            type="button"
            variant="ghost-muted"
            size="sm"
            data-testid="accounts-antigravity-powertools-back"
            className="-ml-2"
            onClick={onBack}
          >
            <ChevronLeft className="size-4" />
            {t('agyPowertools.subpage.backToAccounts', 'Back to AI Provider Accounts')}
          </Button>
        ) : null}
        <div className="space-y-1">
          <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight text-foreground">
            <AgentIcon agent="antigravity" size={18} />
            {t('agyPowertools.subpage.title', 'Antigravity · AGY Powertools')}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t(
              'agyPowertools.section.description',
              'Native Antigravity telemetry, weekly quota cycle analytics, 53-week heatmap, floating Task HUD, and Beta controls.'
            )}
          </p>
        </div>
      </div>
      <AgyPowertoolsSettingsPane />
    </div>
  )
}
