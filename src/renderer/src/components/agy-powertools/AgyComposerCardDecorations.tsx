import { AgyComposerWorkingGlow } from './AgyComposerFrameOverlays'
import { useAgyPowertoolsConfig } from './use-agy-powertools-config'
import { cn } from '@/lib/class-names'
import type { ReactNode } from 'react'

export function AgyComposerCardFrame({
  children,
  agent,
  isWorking,
  disabled,
  joined,
  edit,
  launch
}: {
  children: ReactNode
  agent?: string
  isWorking: boolean
  disabled: boolean
  joined: boolean
  edit: boolean
  launch: boolean
}): React.JSX.Element {
  return (
    <div
      className={cn(
        'agy-working-glow-frame',
        edit ? 'rounded-lg' : 'rounded-xl',
        joined && 'rounded-t-none'
      )}
    >
      {!launch && !edit ? (
        <AgyComposerCardDecorations agent={agent} isWorking={isWorking} disabled={disabled} />
      ) : null}
      {children}
    </div>
  )
}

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
