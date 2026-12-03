import { createLocalizedCatalog } from '@/i18n/localized-catalog'
import { translate } from '@/i18n/i18n'
import type { SettingsSearchEntry } from '../search/settings-search'
import { translateSearchKeyword } from '../search/settings-search-keywords'

export const getAgyPowertoolsSearchEntries = createLocalizedCatalog((): SettingsSearchEntry[] => [
  {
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
    title: translate(
      'agyPowertools.search.composerTitle',
      'Composer Context Breakdown, Sparkline & Quota Halo'
    ),
    description: translate(
      'agyPowertools.search.composerDesc',
      'Interactive context breakdown popover, throughput sparkline, dual-ring quota, and outer frame quota halo.'
    ),
    keywords: [
      ...translateSearchKeyword('agyPowertools.search.kwContext', 'context'),
      ...translateSearchKeyword('agyPowertools.search.kwSparkline', 'sparkline'),
      ...translateSearchKeyword('agyPowertools.search.kwThroughput', 'throughput'),
      ...translateSearchKeyword('agyPowertools.search.kwDualRing', 'dual ring'),
      ...translateSearchKeyword('agyPowertools.search.kwHalo', 'halo'),
      ...translateSearchKeyword('agyPowertools.search.kwComposer', 'composer')
    ]
  },
  {
    title: translate(
      'agyPowertools.search.hudTitle',
      'Bot Live HUD, 3D Particle Sphere & 20-Dot Matrix'
    ),
    description: translate(
      'agyPowertools.search.hudDesc',
      'Live step checklist HUD with 3D particle sphere, 20-dot matrix progress bar, subagents, and narrow-window pinning.'
    ),
    keywords: [
      ...translateSearchKeyword('agyPowertools.search.kwBotHud', 'bot hud'),
      ...translateSearchKeyword('agyPowertools.search.kwParticleSphere', 'particle sphere'),
      ...translateSearchKeyword('agyPowertools.search.kwMatrix', 'matrix'),
      ...translateSearchKeyword('agyPowertools.search.kwSubagent', 'subagent'),
      ...translateSearchKeyword('agyPowertools.search.kwPin', 'pin')
    ]
  },
  {
    title: translate('agyPowertools.search.sidebarTitle', 'Working Input Glow & Sidebar Status'),
    description: translate(
      'agyPowertools.search.sidebarDesc',
      'Sidebar AGY status strip and working-state flowing input glow (default off).'
    ),
    keywords: [
      ...translateSearchKeyword('agyPowertools.search.kwGlow', 'glow'),
      ...translateSearchKeyword('agyPowertools.search.kwShimmer', 'shimmer'),
      ...translateSearchKeyword('agyPowertools.search.kwSidebar', 'sidebar'),
      ...translateSearchKeyword('agyPowertools.search.kwWorking', 'working')
    ]
  },
  {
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
