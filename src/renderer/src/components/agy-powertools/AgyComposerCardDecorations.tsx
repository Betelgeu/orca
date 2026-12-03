import { AgyComposerWorkingGlow } from './AgyComposerFrameOverlays'
import { useAgyPowertoolsConfig } from './use-agy-powertools-config'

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

  if (!config.enabled || agent !== 'antigravity') {
    return null
  }

  const showWorkingGlow = config.workingInputGlow && isWorking && !disabled
  if (!showWorkingGlow) {
    return null
  }

  return (
    <AgyComposerWorkingGlow
      active={showWorkingGlow}
      palette={config.workingInputGlowPalette}
      speedPercent={config.workingInputGlowSpeed}
    />
  )
}
