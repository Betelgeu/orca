import { expect, it } from 'vitest'
import { applyTagDelta, matchesTagQuery, normalizeTags } from './tags'

it('normalizes display labels, requires exact AND matches, and only manual edits can restore suppressed labels', () => {
  expect(normalizeTags([' ＃ＳＳＨ ', 'ssh', '架构', 'Deep  Work'])).toEqual([
    'SSH',
    '架构',
    'Deep Work'
  ])
  let metadata = applyTagDelta({}, { operation: 'add', tags: ['SSH', '架构', 'Deep Work'] }, 'bot')
  expect(matchesTagQuery('#ssh ＃架构 #"Deep Work" report', metadata.tags, ['Report alpha'])).toBe(
    true
  )
  expect(matchesTagQuery('#架', metadata.tags)).toBe(false)
  metadata = applyTagDelta(metadata, { operation: 'remove', tags: ['ssh'] }, 'manual')
  for (const source of ['bot', 'ai', 'inherited'] as const) {
    expect(applyTagDelta(metadata, { operation: 'add', tags: ['ＳＳＨ'] }, source)).toEqual(
      metadata
    )
  }
  metadata = applyTagDelta(metadata, { operation: 'add', tags: ['ssh'] }, 'manual')
  expect(metadata.tags).toEqual(['架构', 'Deep Work', 'ssh'])
  expect(metadata.suppressedTags).toEqual([])
  expect(applyTagDelta(metadata, { operation: 'remove', tags: ['SSH'] }, 'bot')).toEqual(metadata)
})
