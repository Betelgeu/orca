import { describe, expect, it } from 'vitest'
import { decodeForkGroupPreferences } from './fork-chat-group-preferences'

describe('fork group preferences', () => {
  it('restores edited groups without accepting malformed stored values', () => {
    const text = JSON.stringify({
      root: { name: '新名称', color: 'purple', collapsed: true },
      invalid: { name: 'Bad', color: 'invisible', collapsed: true }
    })
    expect(decodeForkGroupPreferences(text)).toEqual({
      root: { name: '新名称', color: 'purple', collapsed: true }
    })
    expect(decodeForkGroupPreferences('{invalid')).toEqual({})
  })
})
