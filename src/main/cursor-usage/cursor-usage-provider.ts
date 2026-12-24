import type { UsageProvider } from '../usage/provider-lifecycle/usage-provider-contract'
import { scanCursorUsageSourcesViaWorker } from '../usage/scan-worker/usage-scan-worker-spawn'
import type { CursorUsageDailyAggregate, CursorUsageSession } from './types'

export const CURSOR_USAGE_SCHEMA_VERSION = 1

export const cursorUsageProvider = {
  id: 'cursor',
  label: 'Cursor',
  schemaVersion: CURSOR_USAGE_SCHEMA_VERSION,
  scan: scanCursorUsageSourcesViaWorker
} satisfies UsageProvider<CursorUsageSession, CursorUsageDailyAggregate>
