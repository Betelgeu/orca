import { translate } from '@/i18n/i18n'
import type { SlashCommandDescriptionCopy } from './native-chat-slash-command-descriptions'

export const ANTIGRAVITY_SLASH_COMMAND_DESCRIPTIONS: SlashCommandDescriptionCopy = {
  btw: {
    'Ask a side question in a fork beside this chat': () =>
      translate(
        'components.native-chat.sideChat.description',
        'Ask a side question in a fork beside this chat'
      )
  },
  side: {
    'Ask a side question in a fork beside this chat': () =>
      translate(
        'components.native-chat.sideChat.description',
        'Ask a side question in a fork beside this chat'
      )
  },
  fork: {
    'Fork this chat from its latest response': () =>
      translate(
        'components.native-chat.fork.commandDescription',
        'Fork this chat from its latest response'
      )
  },
  goal: {
    'Run a long-running autonomous goal until completed': () =>
      translate(
        'components.native-chat.antigravitySlashCommands.goal',
        'Run a long-running autonomous goal until completed'
      )
  },
  schedule: {
    'Schedule a recurring cron job or one-time timer': () =>
      translate(
        'components.native-chat.antigravitySlashCommands.schedule',
        'Schedule a recurring cron job or one-time timer'
      )
  },
  'grill-me': {
    'Stress-test a plan through an interactive design interview': () =>
      translate(
        'components.native-chat.antigravitySlashCommands.grillMe',
        'Stress-test a plan through an interactive design interview'
      )
  },
  boost: {
    'Deep thinking, strategic planning, and rigorous verification': () =>
      translate(
        'components.native-chat.antigravitySlashCommands.boost',
        'Deep thinking, strategic planning, and rigorous verification'
      )
  },
  learn: {
    'Persist a correction or setup workflow for future tasks': () =>
      translate(
        'components.native-chat.antigravitySlashCommands.learn',
        'Persist a correction or setup workflow for future tasks'
      )
  },
  teamwork: {
    'Collaborate with a team of autonomous agents': () =>
      translate(
        'components.native-chat.antigravitySlashCommands.teamwork',
        'Collaborate with a team of autonomous agents'
      )
  },
  browser: {
    'Search the web or interact with web applications': () =>
      translate(
        'components.native-chat.antigravitySlashCommands.browser',
        'Search the web or interact with web applications'
      )
  },
  artifact: {
    'Review or manage conversation artifacts': () =>
      translate(
        'components.native-chat.antigravitySlashCommands.artifact',
        'Review or manage conversation artifacts'
      )
  }
}
