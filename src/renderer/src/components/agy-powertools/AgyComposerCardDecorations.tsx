import { AgyComposerQuotaHalo, AgyComposerWorkingGlow } from './AgyComposerFrameOverlays'
import { useAgyDualRingQuota, useAgyPowertoolsConfig } from './use-agy-powertools-config'

export function AgyComposerCardDecorations({
  agent,
  isWorking,
  disabled = false
}: {
  agent?: string
  isWorking: boolean
  disabled?: boolean
}): React.JSX.Element | null {
  const { config } = useAgyPowertoolsConfig()
  const { quota } = useAgyDualRingQuota()

  if (!config.enabled || agent !== 'antigravity') {
    return null
  }

  const showHalo = config.composerQuotaHalo && quota.status === 'ok'
  const showWorkingGlow = config.workingInputGlow && isWorking && !disabled
  if (!showHalo && !showWorkingGlow) {
    return null
  }

  const haloPercent =
    config.composerQuotaWindow === 'weekly'
      ? quota.weeklyRemainingPercent
      : (quota.fiveHourRemainingPercent ?? quota.weeklyRemainingPercent)
  const haloTone = config.composerQuotaWindow === 'weekly' ? quota.weeklyTone : quota.fiveHourTone

  return (
    <>
      {showHalo ? (
        <AgyComposerQuotaHalo
          remainingPercent={haloPercent}
          tone={haloTone}
          haloTone={config.composerQuotaHaloTone}
          dimmed={showWorkingGlow}
        />
      ) : null}
      <AgyComposerWorkingGlow
        active={showWorkingGlow}
        palette={config.workingInputGlowPalette}
        speedPercent={config.workingInputGlowSpeed}
      />
    </>
  )
}
