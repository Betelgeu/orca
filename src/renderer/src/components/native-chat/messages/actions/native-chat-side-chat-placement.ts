import { useSyncExternalStore } from 'react'
import { createNonSecureContextUuid } from '../../../../../../shared/identifiers/non-secure-context-uuid'
import { temporarySideChatSessionId } from '../../../../../../shared/native-chat/temporary-side-chat'
import { AGENT_SESSION_TEMPORARY_SIDE_CHAT_RUNTIME_CAPABILITY } from '../../../../../../shared/agent-session/lifecycle/operations/agent-session-create-capabilities'
import { structuredAgentSessionCreateParams } from '../../../../../../shared/agent-session/lifecycle/operations/structured-agent-session-create'
import { structuredAgentSessionTabId } from '../../../../../../shared/agent-session/view/structured-agent-session-projection'
import type {
  AgentSessionAttachResult,
  AgentSessionMutationResult
} from '../../../../../../shared/agent-session/agent-session-wire'
import type { OrcaChatDeleteResult } from '../../../../../../shared/agent-session/chat-deletion/orca-chat-delete'
import { callStructuredAgentSession } from '@/runtime/native-chat/requests/structured-agent-session-call'
import {
  runtimeEnvironmentCapabilityProof,
  type RuntimeCapabilityProof
} from '@/runtime/rpc/compatibility/runtime-capability-proof'
import { toRuntimeWorktreeSelector } from '@/runtime/rpc/targets/runtime-worktree-selector'
import { deleteNativeChatComposerDraft } from '../../drafts/native-chat-composer-draft-removal'
import { structuredAgentSessionDraftScopeKey } from '../../drafts/native-chat-draft-scope'
import type { NativeChatForkRequest } from './native-chat-fork-launch'
import type { RuntimeClientTarget } from '../../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import type { AgentType } from '../../../../../../shared/agent-status/contracts/agent-status-types'
import { createTemporaryChatState } from './temporary-native-chat-state'

export type TemporaryNativeChat = {
  sourceTabId: string
  sessionId: string
  tabId: string
  worktreeId: string
  target: RuntimeClientTarget
  agent: AgentType
  ready: boolean
  proof?: RuntimeCapabilityProof
}

export type TemporaryNativeChatOpenResult =
  | { kind: 'opened'; side: TemporaryNativeChat; questionSent: boolean }
  | { kind: 'cancelled' | 'failed' }

const state = createTemporaryChatState<TemporaryNativeChat>()
const changed = new EventTarget()

function subscribe(listener: () => void): () => void {
  changed.addEventListener('change', listener)
  return () => changed.removeEventListener('change', listener)
}

export function useTemporaryNativeChat(sourceTabId: string): TemporaryNativeChat | null {
  return useSyncExternalStore(
    subscribe,
    () => state.get(sourceTabId),
    () => null
  )
}

export function temporaryNativeChatOwner(tabId: string): string | null {
  return state.owner(tabId)
}

async function disposeSide(side: TemporaryNativeChat): Promise<void> {
  const options = pinnedOptions(side.proof)
  const close = () =>
    callStructuredAgentSession(
      side.target,
      'agentSession.close',
      { sessionId: side.sessionId },
      options
    )
  try {
    const result = await callStructuredAgentSession<OrcaChatDeleteResult>(
      side.target,
      'agentSession.delete',
      { sessionId: side.sessionId },
      options
    )
    if (result.outcome !== 'deleted') {
      await close()
    }
  } catch {
    await close().catch(() => {})
  }
  deleteNativeChatComposerDraft(structuredAgentSessionDraftScopeKey(side.sessionId))
}

function pinnedOptions(proof: RuntimeCapabilityProof | undefined) {
  return proof
    ? {
        expectedEnvironmentRuntimeId: proof.runtimeId,
        expectedEnvironmentPairingRevision: proof.pairingRevision
      }
    : {}
}

export function closeTemporaryNativeChat(sourceTabId: string): void {
  const side = state.close(sourceTabId)
  if (!side) {
    return
  }
  changed.dispatchEvent(new Event('change'))
  // A pending create owns retirement when its answer arrives.
  if (side.ready) {
    void disposeSide(side)
  }
}

export async function openTemporaryNativeChat(
  sourceTabId: string,
  request: NativeChatForkRequest,
  question?: string
): Promise<TemporaryNativeChatOpenResult> {
  const { target, agent, worktreeId } = request
  closeTemporaryNativeChat(sourceTabId)
  const sessionId = temporarySideChatSessionId(createNonSecureContextUuid())
  const tabId = structuredAgentSessionTabId(sessionId)
  const opening: TemporaryNativeChat = {
    sourceTabId,
    sessionId,
    tabId,
    target,
    agent,
    worktreeId,
    ready: false
  }
  state.open(opening)
  changed.dispatchEvent(new Event('change'))
  let createSent = false
  try {
    if (target.kind === 'environment') {
      const proof = await runtimeEnvironmentCapabilityProof(
        target.environmentId,
        AGENT_SESSION_TEMPORARY_SIDE_CHAT_RUNTIME_CAPABILITY
      )
      opening.proof = proof
      if (!proof.supported) {
        if (state.get(sourceTabId) !== opening) {
          return { kind: 'cancelled' }
        }
        closeTemporaryNativeChat(sourceTabId)
        return { kind: 'failed' }
      }
    }
    if (state.get(sourceTabId) !== opening) {
      return { kind: 'cancelled' }
    }
    createSent = true
    const result = await callStructuredAgentSession<
      AgentSessionMutationResult<AgentSessionAttachResult>
    >(
      target,
      'agentSession.create',
      structuredAgentSessionCreateParams({
        sessionId,
        worktree: toRuntimeWorktreeSelector(worktreeId),
        agent,
        forkFrom: request.forkFrom,
        ...(question
          ? {
              firstMessage: {
                clientMessageId: createNonSecureContextUuid(),
                body: { kind: 'message', role: 'user', blocks: [{ type: 'text', text: question }] }
              }
            }
          : {}),
        randomUuid: createNonSecureContextUuid
      }),
      pinnedOptions(opening.proof)
    )
    if (!result.ok) {
      throw new Error(result.refusal.message)
    }
    const ready = state.settle(opening)
    if (!ready) {
      await disposeSide(opening)
      return { kind: 'cancelled' }
    }
    changed.dispatchEvent(new Event('change'))
    return {
      kind: 'opened',
      side: ready,
      questionSent: !question || Boolean(result.value.firstMessage)
    }
  } catch {
    const current = state.get(sourceTabId) === opening
    if (current) {
      closeTemporaryNativeChat(sourceTabId)
    }
    if (createSent) {
      await disposeSide(opening)
    }
    return { kind: current ? 'failed' : 'cancelled' }
  }
}
