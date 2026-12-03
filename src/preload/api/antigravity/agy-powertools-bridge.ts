import { ipcRenderer } from 'electron'
import type {
  AgyAnalyticsQuery,
  AgyIntentPredictionRequest,
  AgyIntentPredictionResult,
  AgySessionTelemetrySnapshot,
  AgyThinkingTranslationRequest,
  AgyThinkingTranslationResult,
  AgyWeeklyAnalyticsSnapshot
} from '../../../shared/antigravity-powertools/agy-powertools-types'

export type AgyPowertoolsApi = {
  getSessionTelemetry: (conversationId?: string | null) => Promise<AgySessionTelemetrySnapshot>
  getWeeklyAnalytics: (query?: AgyAnalyticsQuery) => Promise<AgyWeeklyAnalyticsSnapshot>
  translateThinking: (
    request: AgyThinkingTranslationRequest
  ) => Promise<AgyThinkingTranslationResult>
  predictIntent: (request: AgyIntentPredictionRequest) => Promise<AgyIntentPredictionResult>
}

export const agyPowertoolsApi: AgyPowertoolsApi = {
  getSessionTelemetry: (conversationId) =>
    ipcRenderer.invoke('agyPowertools:getSessionTelemetry', conversationId),
  getWeeklyAnalytics: (query) => ipcRenderer.invoke('agyPowertools:getWeeklyAnalytics', query),
  translateThinking: (request) => ipcRenderer.invoke('agyPowertools:translateThinking', request),
  predictIntent: (request) => ipcRenderer.invoke('agyPowertools:predictIntent', request)
}
