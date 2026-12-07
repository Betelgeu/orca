import { CLI_GLOBAL_FLAGS } from '../../shared/cli/cli-argument-boundary'
import type { CommandSpec } from '../discovery/command-spec'

export const TAG_COMMAND_SPECS: CommandSpec[] = ['add', 'rm', 'list'].map((operation) => ({
  path: ['tag', operation],
  summary: `${operation === 'rm' ? 'Remove' : operation === 'add' ? 'Add' : 'List'} tags on a session, item or HTML report`,
  usage: `orca tag ${operation} <session:here|session:id|item:n|html:id>${operation === 'list' ? '' : ' <tag>...'} [--json]`,
  allowedFlags: [...CLI_GLOBAL_FLAGS, 'target', ...(operation === 'list' ? [] : ['tag'])],
  positionalArgs: operation === 'list' ? ['target'] : ['target', 'tag'],
  repeatableFlags: ['tag'],
  variadicPositional: operation !== 'list'
}))
