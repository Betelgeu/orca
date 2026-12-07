import { getRepeatedStringFlag, getRequiredStringFlag } from './arguments/flags'
import type { CommandHandler } from './dispatch/dispatch'
import { printResult } from './output/command-result-output'
import { normalizeTags, parseTagTarget } from '../shared/tags/tags'

function handler(operation?: 'add' | 'remove'): CommandHandler {
  return async ({ client, flags, json }) => {
    const target = getRequiredStringFlag(flags, 'target')
    parseTagTarget(target)
    const tags = getRepeatedStringFlag(flags, 'tag')
    if (operation && !tags.length) {
      throw new Error('Provide at least one tag')
    }
    const result = await client.call<{ tags: string[] }>('bots.tags', {
      target,
      ...(operation
        ? { delta: { operation, tags: operation === 'add' ? normalizeTags(tags) : tags } }
        : {})
    })
    printResult(result, json, (value) => value.tags.map((tag) => `#${tag}`).join('\n'))
  }
}

export const TAG_HANDLERS = {
  'tag add': handler('add'),
  'tag rm': handler('remove'),
  'tag list': handler()
}
