import { ipcMain } from 'electron'
import type { RateLimitService } from '../rate-limits/service/rate-limit-service'
import type {
  AgyAnalyticsQuery,
  AgyIntentPredictionRequest,
  AgyThinkingTranslationRequest
} from '../../shared/antigravity-powertools/agy-powertools-types'
import { AgyPowertoolsService } from '../antigravity-powertools/agy-powertools-service'

export function registerAgyPowertoolsHandlers(
  options: { rateLimits?: RateLimitService } = {}
): void {
  const service = new AgyPowertoolsService({ rateLimits: options.rateLimits })

  ipcMain.handle('agyPowertools:getSessionTelemetry', (_event, conversationId?: string | null) =>
    service.getSessionTelemetry(conversationId)
  )

  ipcMain.handle('agyPowertools:getWeeklyAnalytics', (_event, query?: AgyAnalyticsQuery) =>
    service.getWeeklyAnalytics(query)
  )

  ipcMain.handle(
    'agyPowertools:translateThinking',
    (_event, request: AgyThinkingTranslationRequest) => service.translateThinking(request)
  )

  ipcMain.handle('agyPowertools:predictIntent', (_event, request: AgyIntentPredictionRequest) =>
    service.predictIntent(request)
  )
}
