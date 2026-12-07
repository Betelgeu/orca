import { describe, expect, it } from 'vitest'
import { createTemporaryChatState } from './temporary-native-chat-state'

describe('temporary native chat ownership', () => {
  it('never revives a closed opening or disturbs its replacement when creation settles late', () => {
    const state = createTemporaryChatState()
    const opening = {
      sourceTabId: 'source',
      tabId: 'temporary',
      worktreeId: 'workspace',
      ready: false
    }
    const replacement = { ...opening, tabId: 'replacement' }
    state.open(opening)
    expect(state.owner('temporary')).toBe('workspace')
    expect(state.close('source')).toBe(opening)
    expect(state.owner('temporary')).toBeNull()
    state.open(replacement)
    expect(state.settle(opening)).toBeNull()
    expect(state.settle(replacement)).toEqual({ ...replacement, ready: true })
    expect(state.close('source')?.ready).toBe(true)
    expect(state.get('source')).toBeNull()
    expect(state.owner('replacement')).toBeNull()
  })
})
