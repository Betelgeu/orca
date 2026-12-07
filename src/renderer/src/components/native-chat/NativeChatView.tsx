import { BotChatRoom } from '../bots/use-bot-chat-composer-room'
import { NativeChatSessionGate } from './host-access/NativeChatSessionGate'
import { NativeChatStructuredSession } from './NativeChatStructuredSession'
import { NativeChatResolvedView } from './NativeChatResolvedView'
import { useNativeChatStatusEntry } from './session/status/use-native-chat-status-entry'
import type { NativeChatViewProps } from './native-chat-view-types'
import { NativeChatPaneFileDropSurface } from './attachments/intake/NativeChatPaneFileDropSurface'
import { NativeChatTabTranscriptScope } from './native-chat-transcript-scope'
import { NativeChatWorkersProvider } from './native-chat-workers-context'
import { useEffect } from 'react'
import { NativeChatSideChatLayout } from './NativeChatSideChatLayout'
import { useTranslate } from '@/i18n/use-translate'
import { NativeChatPaneLifetime } from './pane/ownership/native-chat-pane-lifetime'
import { NativeChatViewTabContext } from './pane/ownership/native-chat-view-memory'
import { NativeChatComposerEditorOwner } from './composer/editor/native-chat-composer-editor-owner'
import { NativeChatHostOutageOwner } from './host-access/native-chat-host-outage-owner'
import {
  closeTemporaryNativeChat,
  useTemporaryNativeChat
} from './messages/actions/native-chat-side-chat-placement'

export type { NativeChatViewProps } from './native-chat-view-types'

export default function NativeChatView(props: NativeChatViewProps): React.JSX.Element {
  return (
    <NativeChatPaneFileDropSurface className="relative flex h-full min-h-0 min-w-0 w-full">
      {props.mode === 'structured' ? (
        <StructuredChatWithSide {...props} />
      ) : (
        <NativeChatBridgeView {...props} />
      )}
    </NativeChatPaneFileDropSurface>
  )
}

function StructuredChatContent(props: Extract<NativeChatViewProps, { mode: 'structured' }>) {
  return (
    <NativeChatTabTranscriptScope
      tabId={props.tabId}
      isVisible={props.isVisible}
      sessionId={props.sessionId}
      target={props.target}
    >
      <NativeChatWorkersProvider
        target={props.target}
        sessionId={props.sessionId}
        visible={props.isVisible}
      >
        <BotChatRoom tabId={props.tabId} sessionId={props.sessionId}>
          <NativeChatStructuredSession {...props} />
        </BotChatRoom>
      </NativeChatWorkersProvider>
    </NativeChatTabTranscriptScope>
  )
}

function StructuredChatWithSide(props: Extract<NativeChatViewProps, { mode: 'structured' }>) {
  const side = useTemporaryNativeChat(props.tabId)
  const t = useTranslate()
  useEffect(() => {
    const tabId = props.tabId
    return () => closeTemporaryNativeChat(tabId)
  }, [props.tabId, props.sessionId])
  return (
    <NativeChatSideChatLayout
      onClose={() => closeTemporaryNativeChat(props.tabId)}
      side={
        side ? (
          side.ready ? (
            <NativeChatViewTabContext value={null}>
              <NativeChatPaneLifetime isVisible={props.isVisible} conversationKey={side.sessionId}>
                <NativeChatHostOutageOwner target={side.target}>
                  <NativeChatComposerEditorOwner>
                    <StructuredChatContent
                      key={side.sessionId}
                      mode="structured"
                      tabId={side.tabId}
                      sessionId={side.sessionId}
                      agent={side.agent}
                      target={side.target}
                      isVisible={props.isVisible}
                      isFocusedGroup={false}
                    />
                  </NativeChatComposerEditorOwner>
                </NativeChatHostOutageOwner>
              </NativeChatPaneLifetime>
            </NativeChatViewTabContext>
          ) : (
            <div className="m-auto text-xs text-muted-foreground">
              {t('components.native-chat.sideChat.opening', 'Opening side chat…')}
            </div>
          )
        ) : undefined
      }
    >
      <StructuredChatContent {...props} />
    </NativeChatSideChatLayout>
  )
}

function NativeChatBridgeView({
  terminalTabId,
  isVisible,
  isFocusedGroup,
  paneKey: preferredPaneKey,
  targetPtyId = null,
  launchAgent,
  resolvedAgent,
  ownsTabWideLaunchDraft,
  onSwitchToTerminal,
  readTerminalDraft,
  contextMenuActions
}: Exclude<NativeChatViewProps, { mode: 'structured' }>): React.JSX.Element {
  const { entry: agentStatusEntry, paneKey } = useNativeChatStatusEntry(
    terminalTabId,
    preferredPaneKey
  )
  return (
    <NativeChatSessionGate
      paneKey={paneKey}
      launchAgent={launchAgent}
      resolvedAgent={resolvedAgent}
      agentStatusEntry={agentStatusEntry}
      ptyId={targetPtyId}
    >
      {(resolution) => (
        <NativeChatTabTranscriptScope
          sessionId={resolution.sessionId}
          tabId={terminalTabId}
          isVisible={isVisible}
        >
          <NativeChatResolvedView
            paneKey={resolution.paneKey}
            agent={resolution.agent}
            sessionId={resolution.sessionId}
            transcriptPath={resolution.transcriptPath}
            isVisible={isVisible}
            isFocusedGroup={isFocusedGroup}
            targetPtyId={targetPtyId}
            terminalTabId={terminalTabId}
            ownsTabWideLaunchDraft={ownsTabWideLaunchDraft}
            onSwitchToTerminal={onSwitchToTerminal}
            readTerminalDraft={readTerminalDraft}
            contextMenuActions={contextMenuActions}
          />
        </NativeChatTabTranscriptScope>
      )}
    </NativeChatSessionGate>
  )
}
