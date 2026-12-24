import {
  Bookmark,
  Bug,
  Cpu,
  Database,
  FlaskConical,
  Globe,
  Layers,
  Rocket,
  Shield,
  Sparkles,
  Terminal,
  Wrench
} from 'lucide-react'
import type { BotChatIcon } from '../../../../shared/bots/bot-chat-management'
import type { Translate } from '@/i18n/use-translate'

export const CHAT_ICONS = {
  rocket: Rocket,
  wrench: Wrench,
  bug: Bug,
  cpu: Cpu,
  terminal: Terminal,
  database: Database,
  globe: Globe,
  sparkles: Sparkles,
  bookmark: Bookmark,
  layers: Layers,
  flask: FlaskConical,
  shield: Shield
} satisfies Record<BotChatIcon, typeof Rocket>

export function chatIconLabel(t: Translate, icon: BotChatIcon): string {
  switch (icon) {
    case 'rocket':
      return t('bots.chats.iconRocket', 'Rocket')
    case 'wrench':
      return t('bots.chats.iconWrench', 'Wrench')
    case 'bug':
      return t('bots.chats.iconBug', 'Bug')
    case 'cpu':
      return t('bots.chats.iconCpu', 'Processor')
    case 'terminal':
      return t('bots.chats.iconTerminal', 'Terminal')
    case 'database':
      return t('bots.chats.iconDatabase', 'Database')
    case 'globe':
      return t('bots.chats.iconGlobe', 'Globe')
    case 'sparkles':
      return t('bots.chats.iconSparkles', 'Sparkles')
    case 'bookmark':
      return t('bots.chats.iconBookmark', 'Bookmark')
    case 'layers':
      return t('bots.chats.iconLayers', 'Layers')
    case 'flask':
      return t('bots.chats.iconFlask', 'Experiment')
    case 'shield':
      return t('bots.chats.iconShield', 'Shield')
  }
}
