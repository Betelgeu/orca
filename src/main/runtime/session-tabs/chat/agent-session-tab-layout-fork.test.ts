import { describe, expect, it } from 'vitest'
import { getDefaultWorkspaceSession } from '../../../../shared/orca-profiles/constants'
import { loadChatTabLayout, withChatTabChanges } from './agent-session-tab-layout'

describe('fork tab placement', () => {
  it('opens the child beside its source in tab order without creating another pane group', () => {
    const worktreeId = 'folder:fork-fixture'
    const original = withChatTabChanges('local', getDefaultWorkspaceSession(), worktreeId, [
      { open: { sessionId: 'source-chat', agent: 'codex', tabId: 'source-tab' } }
    ])
    expect(original).not.toBeNull()
    const source = loadChatTabLayout('local', original!, worktreeId).loaded.layout.workspaces[
      worktreeId
    ]!
    const groupId = source.groups[0]!.id
    const forked = withChatTabChanges('local', original!, worktreeId, [
      {
        open: {
          sessionId: 'child-chat',
          agent: 'codex',
          tabId: 'child-tab',
          placement: { groupId, afterTabId: 'source-tab' }
        }
      }
    ])
    expect(forked).not.toBeNull()
    const workspace = loadChatTabLayout('local', forked!, worktreeId).loaded.layout.workspaces[
      worktreeId
    ]!
    expect(workspace.groups).toEqual([{ id: groupId, tabOrder: ['source-tab', 'child-tab'] }])
    expect(workspace.groupLayout).toEqual(source.groupLayout)
  })
})
