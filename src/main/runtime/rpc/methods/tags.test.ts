import { expect, it } from 'vitest'
import { TAGS_METHOD } from './tags'
import type { RpcContext } from '../core'
import { isOrcaSessionId } from '../../../../shared/agent-session/identity/orca-session-address'

it('refuses unverified here and explicit sessions outside the authenticated caller before opening storage', async () => {
  // Only the identity is needed: every storage access here must be refused.
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the absent runtime makes an unintended storage read fail the test.
  const context = { caller: { kind: 'local-cli' } } as unknown as RpcContext
  const delta = { operation: 'add', tags: ['架构'] } as const
  await expect(
    TAGS_METHOD.handler(
      TAGS_METHOD.params.parse({ target: 'session:here', callerSessionId: 'spoofed', delta }),
      context
    )
  ).rejects.toThrow('authenticated caller session')
  const sessionId = 'session-own-0001'
  if (!isOrcaSessionId(sessionId)) {
    throw new Error('Invalid fixture id')
  }
  await expect(
    TAGS_METHOD.handler(TAGS_METHOD.params.parse({ target: 'session:session-other-0001', delta }), {
      ...context,
      orchestrationCaller: {
        address: `orca_session_id:${sessionId}`,
        orcaSessionId: sessionId,
        sessionId,
        workspaceId: 'folder:synthetic',
        paneKey: null,
        terminalHandle: null
      }
    })
  ).rejects.toThrow('not the authenticated caller')
})
