import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { useTranslate } from '@/i18n/use-translate'
import { SettingsGroup } from '../section-layout/SettingsGroup'
import { SettingsRow, SettingsSwitchRow } from '../form-controls/SettingsFormControls'
import {
  AGY_WORKING_GLOW_PALETTES,
  isAgyThinkingDisplayMode,
  isAgyWorkingGlowPalette,
  type AgyPowertoolsConfig
} from '../../../../../shared/antigravity-powertools/agy-powertools-settings'

type AgyPowertoolsSidebarAndBetaGroupsProps = {
  config: AgyPowertoolsConfig
  onPatch: (patch: Partial<AgyPowertoolsConfig>) => void
}

function paletteLabel(palette: string, t: ReturnType<typeof useTranslate>): string {
  switch (palette) {
    case 'gemini':
      return t('agyPowertools.settings.paletteGemini', 'Gemini')
    case 'aurora':
      return t('agyPowertools.settings.paletteAurora', 'Aurora')
    case 'accent':
      return t('agyPowertools.settings.paletteAccent', 'Theme Accent')
    case 'quota':
      return t('agyPowertools.settings.paletteQuota', 'Quota Color')
    default:
      return palette
  }
}

export function AgyPowertoolsSidebarAndBetaGroups({
  config,
  onPatch
}: AgyPowertoolsSidebarAndBetaGroupsProps): React.JSX.Element {
  const t = useTranslate()

  const languageOptions = [
    { value: 'zh-CN', label: t('agyPowertools.settings.lang.zhCN', '简体中文 (zh-CN)') },
    { value: 'zh-TW', label: t('agyPowertools.settings.lang.zhTW', '繁體中文 (zh-TW)') },
    { value: 'en', label: t('agyPowertools.settings.lang.en', 'English (en)') },
    { value: 'ja', label: t('agyPowertools.settings.lang.ja', '日本語 (ja)') },
    { value: 'ko', label: t('agyPowertools.settings.lang.ko', '한국어 (ko)') },
    { value: 'de', label: t('agyPowertools.settings.lang.de', 'Deutsch (de)') },
    { value: 'fr', label: t('agyPowertools.settings.lang.fr', 'Français (fr)') }
  ]

  return (
    <>
      <SettingsGroup
        title={t('agyPowertools.settings.sidebarTitle', 'Sidebar & Working Input Glow')}
        description={t(
          'agyPowertools.settings.sidebarDesc',
          'Sidebar AGY status strip and optional flowing perimeter shimmer while an agent is actively working.'
        )}
      >
        <SettingsSwitchRow
          label={t('agyPowertools.settings.sidebarCardLabel', 'Sidebar AGY status strip')}
          description={t(
            'agyPowertools.settings.sidebarCardDesc',
            'Show live 5h/weekly dual-ring quota and quick controls in the left sidebar.'
          )}
          checked={config.sidebarPowertoolsCard}
          disabled={!config.enabled}
          onChange={() => onPatch({ sidebarPowertoolsCard: !config.sidebarPowertoolsCard })}
        />
        <SettingsSwitchRow
          label={t('agyPowertools.settings.glowLabel', 'Working-state input box flowing glow')}
          description={t(
            'agyPowertools.settings.glowDesc',
            'Default OFF. Animates a subtle flowing shimmer around the composer and sidebar while AGY is actively working.'
          )}
          checked={config.workingInputGlow}
          disabled={!config.enabled}
          onChange={() => onPatch({ workingInputGlow: !config.workingInputGlow })}
        />
        {config.workingInputGlow ? (
          <>
            <SettingsRow
              label={t('agyPowertools.settings.glowPaletteLabel', 'Flowing glow palette')}
              description={t(
                'agyPowertools.settings.glowPaletteDesc',
                'Color gradient used for the working-state border beam.'
              )}
              control={
                <Select
                  value={config.workingInputGlowPalette}
                  disabled={!config.enabled}
                  onValueChange={(v) => {
                    if (isAgyWorkingGlowPalette(v)) {
                      onPatch({ workingInputGlowPalette: v })
                    }
                  }}
                >
                  <SelectTrigger size="sm" className="w-32">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {AGY_WORKING_GLOW_PALETTES.map((palette) => (
                      <SelectItem key={palette} value={palette}>
                        {paletteLabel(palette, t)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              }
            />
            <SettingsRow
              label={t('agyPowertools.settings.glowSpeedLabel', 'Flowing glow speed')}
              description={t(
                'agyPowertools.settings.glowSpeedDesc',
                'Adjust perimeter rotation speed (50% slower to 200% faster).'
              )}
              control={
                <Select
                  value={String(config.workingInputGlowSpeed)}
                  disabled={!config.enabled}
                  onValueChange={(v) => onPatch({ workingInputGlowSpeed: Number(v) })}
                >
                  <SelectTrigger size="sm" className="w-28">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[50, 75, 100, 150, 200].map((speed) => (
                      <SelectItem key={speed} value={String(speed)}>
                        {(speed / 100).toFixed(2)}x
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              }
            />
          </>
        ) : null}
      </SettingsGroup>

      <SettingsGroup
        title={
          <span className="inline-flex items-center gap-2">
            <span>{t('agyPowertools.settings.betaTitle', 'Beta AI Assistance')}</span>
            <Badge variant="outline">{t('agyPowertools.common.beta', 'Beta')}</Badge>
          </span>
        }
        description={t(
          'agyPowertools.settings.betaDesc',
          'Experimental features are disabled by default. Enable individually to test in Antigravity sessions.'
        )}
      >
        <SettingsSwitchRow
          label={t('agyPowertools.settings.thinkingLabel', 'Thinking process translation (Beta)')}
          description={t(
            'agyPowertools.settings.thinkingDesc',
            'Default OFF. Translate reasoning panels while preserving code blocks, paths, and identifiers.'
          )}
          checked={config.betaThinkingTranslation}
          disabled={!config.enabled}
          onChange={() => onPatch({ betaThinkingTranslation: !config.betaThinkingTranslation })}
        />
        {config.betaThinkingTranslation ? (
          <>
            <SettingsRow
              label={t('agyPowertools.settings.thinkingModeLabel', 'Translation display mode')}
              description={t(
                'agyPowertools.settings.thinkingModeDesc',
                'Render translation alongside the original reasoning or replace it with a reveal toggle.'
              )}
              control={
                <Select
                  value={config.betaThinkingDisplayMode}
                  disabled={!config.enabled}
                  onValueChange={(v) => {
                    if (isAgyThinkingDisplayMode(v)) {
                      onPatch({ betaThinkingDisplayMode: v })
                    }
                  }}
                >
                  <SelectTrigger size="sm" className="w-32">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="bilingual">
                      {t('agyPowertools.settings.modeBilingual', 'Bilingual')}
                    </SelectItem>
                    <SelectItem value="replace">
                      {t('agyPowertools.settings.modeReplace', 'Replace')}
                    </SelectItem>
                  </SelectContent>
                </Select>
              }
            />
            <SettingsRow
              label={t('agyPowertools.settings.targetLangLabel', 'Target language')}
              description={t(
                'agyPowertools.settings.targetLangDesc',
                'Language used for thinking translation and intent suggestions.'
              )}
              control={
                <Select
                  value={config.betaThinkingTargetLang}
                  disabled={!config.enabled}
                  onValueChange={(betaThinkingTargetLang) => onPatch({ betaThinkingTargetLang })}
                >
                  <SelectTrigger size="sm" className="w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {languageOptions.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              }
            />
          </>
        ) : null}
        <SettingsSwitchRow
          label={t('agyPowertools.settings.intentLabel', 'Input box intent prediction (Beta)')}
          description={t(
            'agyPowertools.settings.intentDesc',
            'Default OFF. Suggest likely next follow-up prompts inline in the composer (Tab to accept, Esc to dismiss).'
          )}
          checked={config.betaInputIntentPrediction}
          disabled={!config.enabled}
          onChange={() => onPatch({ betaInputIntentPrediction: !config.betaInputIntentPrediction })}
        />
      </SettingsGroup>
    </>
  )
}
