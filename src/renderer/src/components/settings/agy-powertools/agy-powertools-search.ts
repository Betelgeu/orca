import { createLocalizedCatalog } from '@/i18n/localized-catalog'
import { translate } from '@/i18n/i18n'
import { ACCOUNTS_AGY_POWERTOOLS_SECTION_ID } from '../accounts/accounts-sub-pages'
import type { SettingsSearchEntry } from '../search/settings-search'
import { translateSearchKeyword } from '../search/settings-search-keywords'

export const getAgyPowertoolsSearchEntries = createLocalizedCatalog((): SettingsSearchEntry[] => [
  {
    targetSectionId: ACCOUNTS_AGY_POWERTOOLS_SECTION_ID,
    title: translate(
      'agyPowertools.search.analyticsTitle',
      'AGY Powertools & Weekly Quota Analytics'
    ),
    description: translate(
      'agyPowertools.search.analyticsDesc',
      'Weekly quota cycle requests, token breakdown, cache hit rate, reference cost, 53-week heatmap, and model health.'
    ),
    keywords: [
      ...translateSearchKeyword('agyPowertools.search.kwAgy', 'agy'),
      ...translateSearchKeyword('agyPowertools.search.kwAntigravity', 'antigravity'),
      ...translateSearchKeyword('agyPowertools.search.kwPowertools', 'powertools'),
      ...translateSearchKeyword('agyPowertools.search.kwQuota', 'quota'),
      ...translateSearchKeyword('agyPowertools.search.kwWeekly', 'weekly'),
      ...translateSearchKeyword('agyPowertools.search.kwHeatmap', 'heatmap'),
      ...translateSearchKeyword('agyPowertools.search.kwCacheHit', 'cache hit'),
      ...translateSearchKeyword('agyPowertools.search.kwModelHealth', 'model health'),
      ...translateSearchKeyword('agyPowertools.search.kwReferenceCost', 'reference cost')
    ]
  },
  {
    targetSectionId: ACCOUNTS_AGY_POWERTOOLS_SECTION_ID,
    title: translate(
      'agyPowertools.search.composerTitle',
      'Composer Context Breakdown & Throughput Sparkline'
    ),
    description: translate(
      'agyPowertools.search.composerDesc',
      'Interactive multi-color context breakdown popover and live throughput sparkline for Antigravity chats.'
    ),
    keywords: [
      ...translateSearchKeyword('agyPowertools.search.kwContext', 'context'),
      ...translateSearchKeyword('agyPowertools.search.kwSparkline', 'sparkline'),
      ...translateSearchKeyword('agyPowertools.search.kwThroughput', 'throughput'),
      ...translateSearchKeyword('agyPowertools.search.kwComposer', 'composer')
    ]
  },
  {
    targetSectionId: ACCOUNTS_AGY_POWERTOOLS_SECTION_ID,
    title: translate(
      'agyPowertools.search.hudTitle',
      'Floating Task Progress HUD, 3D Particle Sphere & 20-Dot Matrix'
    ),
    description: translate(
      'agyPowertools.search.hudDesc',
      'Compact floating hover task progress badge with 3D particle sphere, 20-dot matrix progress bar, and live step checklist.'
    ),
    keywords: [
      ...translateSearchKeyword('agyPowertools.search.kwBotHud', 'bot hud'),
      ...translateSearchKeyword('agyPowertools.search.kwParticleSphere', 'particle sphere'),
      ...translateSearchKeyword('agyPowertools.search.kwMatrix', 'matrix'),
      ...translateSearchKeyword('agyPowertools.search.kwSubagent', 'subagent')
    ]
  },
  {
    targetSectionId: ACCOUNTS_AGY_POWERTOOLS_SECTION_ID,
    title: translate('agyPowertools.search.sidebarTitle', 'Working Input Flowing Glow'),
    description: translate(
      'agyPowertools.search.sidebarDesc',
      'Flush working-state flowing shimmer along the composer border while AGY is active (default off).'
    ),
    keywords: [
      ...translateSearchKeyword('agyPowertools.search.kwGlow', 'glow'),
      ...translateSearchKeyword('agyPowertools.search.kwShimmer', 'shimmer'),
      ...translateSearchKeyword('agyPowertools.search.kwWorking', 'working')
    ]
  },
  {
    targetSectionId: ACCOUNTS_AGY_POWERTOOLS_SECTION_ID,
    title: translate(
      'agyPowertools.search.betaTitle',
      'Beta Thinking Translation & Intent Prediction'
    ),
    description: translate(
      'agyPowertools.search.betaDesc',
      'Experimental reasoning translation and Tab inline intent prediction (Beta, default off).'
    ),
    keywords: [
      ...translateSearchKeyword('agyPowertools.search.kwBeta', 'beta'),
      ...translateSearchKeyword('agyPowertools.search.kwThinking', 'thinking'),
      ...translateSearchKeyword('agyPowertools.search.kwTranslation', 'translation'),
      ...translateSearchKeyword('agyPowertools.search.kwIntent', 'intent'),
      ...translateSearchKeyword('agyPowertools.search.kwPrediction', 'prediction')
    ]
  }
])
