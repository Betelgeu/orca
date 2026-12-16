import type { AgentSessionModelOption } from '../../../shared/agent-session/options/model-catalog/agent-session-model-option'

export type AcpAdvertisedEfforts = Pick<
  AgentSessionModelOption,
  | 'efforts'
  | 'chatEfforts'
  | 'effortsKnown'
  | 'defaultEffort'
  | 'declaredDefaultEffort'
  | 'levelVariants'
>

type AcpListedModel = { id: string; label: string; description?: string }
export type AcpListedModelChoice = AcpListedModel & { levelVariants?: true }

export type AcpModelVariantFamilies = {
  collapseChoices(models: readonly AcpListedModelChoice[]): AcpListedModelChoice[]
  splitCurrent(
    modelId: string,
    rawModels: readonly AcpListedModelChoice[]
  ): { model: string; effort: string } | null
  resolveModelId(
    family: string,
    effort: string | undefined,
    rawModels: readonly AcpListedModelChoice[],
    currentRawModel?: string
  ): string | null
  efforts(
    family: string,
    rawModels: readonly AcpListedModelChoice[]
  ): AcpAdvertisedEfforts | undefined
  /** Pre-indexes variant efforts for all families in one pass when building a model menu. */
  effortsByFamily?(
    rawModels: readonly AcpListedModelChoice[]
  ): ReadonlyMap<string, AcpAdvertisedEfforts>
}
