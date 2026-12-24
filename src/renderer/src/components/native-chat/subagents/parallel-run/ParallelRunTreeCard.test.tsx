// @vitest-environment happy-dom
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TooltipProvider } from '@/components/ui/tooltip'
import type {
  NativeChatMessage,
  NativeChatSubagentGroupBlock
} from '../../../../../../shared/native-chat/native-chat-types'
import type { NativeChatSubagentRow } from '../../../../../../shared/native-chat/transcript/native-chat-transcript-projection'
import { NativeChatSubagentRun } from '../NativeChatSubagentRun'
import { NativeChatSubagentActivityProvider } from './NativeChatSubagentActivityContext'
import {
  extractParallelSingleLineSummary,
  extractSubagentParallelRun
} from './parallel-run-extract'
import { WorkerDockRoster } from '../../tools/tasks/dock/WorkerDockRoster'
import type { WorkerDockRowView } from '../../tools/tasks/dock/WorkerDockRow'

function toolRow(
  agentId: string,
  id: string,
  name: string,
  input: Record<string, unknown>,
  state: 'running' | 'completed' | 'failed' = 'completed',
  isError = false
): NativeChatSubagentRow {
  const message: NativeChatMessage = {
    id,
    role: 'assistant',
    timestamp: 1_000,
    source: 'transcript',
    agentId,
    blocks: [
      {
        type: 'tool-call',
        callId: `call-${id}`,
        name,
        input,
        state
      },
      ...(state !== 'running'
        ? [
            {
              type: 'tool-result' as const,
              callId: `call-${id}`,
              output: isError ? 'Rate limited, retrying' : 'ok',
              isError
            }
          ]
        : [])
    ]
  }
  return { message, turnKey: undefined }
}

const identityT = ((_key: string, fallback?: string, opts?: Record<string, unknown>) => {
  let out = fallback ?? _key
  if (opts) {
    for (const [k, v] of Object.entries(opts)) {
      out = out.replaceAll(`{{${k}}}`, String(v))
    }
  }
  return out
}) as Parameters<typeof extractSubagentParallelRun>[2]

describe('ParallelRunTreeCard (Phase 1)', () => {
  afterEach(() => {
    cleanup()
  })

  it('extracts clean single-line summary from Markdown replies', () => {
    expect(
      extractParallelSingleLineSummary('## Summary\n\n- **3 bikes** over `80 Nm` on climbs\nMore text')
    ).toBe('Summary')
    expect(
      extractParallelSingleLineSummary('Refresh happens in **two** places:\n- middleware.ts')
    ).toBe('Refresh happens in two places:')
    expect(extractParallelSingleLineSummary('   \n  ')).toBeNull()
  })

  it('caps inline visible steps to the latest 3 and aggregates tool/token telemetry', () => {
    const now = 100_000
    const agents: NativeChatSubagentGroupBlock['agents'] = [
      {
        id: 'a1',
        label: 'Compare motor torque',
        state: 'working',
        tokens: 8_400,
        startedAt: now - 4_000
      },
      {
        id: 'a2',
        label: 'Check battery range',
        state: 'completed',
        tokens: 6_200,
        startedAt: now - 5_000,
        settledAt: now - 1_000,
        lastMessage: 'All 3 cover 30 km on one charge'
      }
    ]
    const subagentRows = new Map<string, readonly NativeChatSubagentRow[]>([
      [
        'a1',
        [
          toolRow('a1', 'r1', 'Read', { file_path: 'src/a.ts' }, 'completed'),
          toolRow('a1', 'r2', 'Grep', { pattern: 'torque' }, 'completed'),
          toolRow('a1', 'r3', 'WebFetch', { url: 'https://example.com' }, 'failed', true),
          toolRow('a1', 'r4', 'Read', { file_path: 'src/b.ts' }, 'running')
        ]
      ],
      ['a2', [toolRow('a2', 'r5', 'Read', { file_path: 'src/range.ts' }, 'completed')]]
    ])

    const { branches, summary } = extractSubagentParallelRun(agents, subagentRows, identityT)
    expect(branches[0].totalSteps).toBe(4)
    expect(branches[0].steps).toHaveLength(3)
    expect(branches[0].steps[1].state).toBe('failed')
    expect(branches[0].steps[2].state).toBe('running')
    expect(branches[1].summary).toBe('All 3 cover 30 km on one charge')
    expect(summary.totalSteps).toBe(5)
    expect(summary.totalTokens).toBe(14_600)
    expect(summary.workingCount).toBe(1)
    expect(summary.completedCount).toBe(1)
  })

  it('auto-expands working branches, auto-collapses completed summaries, and opens subagent sheets', () => {
    const now = Date.now()
    const onOpenSubagent = vi.fn()
    const block: NativeChatSubagentGroupBlock = {
      type: 'subagent-group',
      groupId: 'turn-parallel',
      agents: [
        {
          id: 'a1',
          label: 'Audit auth flow',
          state: 'working',
          tokens: 12_500,
          startedAt: now - 4_500,
          operation: { toolName: 'Read', input: 'src/auth/session.ts' }
        },
        {
          id: 'a2',
          label: 'Map token refresh',
          state: 'completed',
          tokens: 8_100,
          startedAt: now - 6_000,
          settledAt: now - 1_500,
          lastMessage: 'Refresh happens in **two** places'
        }
      ]
    }
    const subagentRows = new Map<string, readonly NativeChatSubagentRow[]>([
      ['a2', [toolRow('a2', 'm1', 'Read', { file_path: 'src/auth/refresh.ts' }, 'completed')]]
    ])

    const { container } = render(
      <TooltipProvider>
        <NativeChatSubagentActivityProvider subagentRows={subagentRows}>
          <NativeChatSubagentRun block={block} onOpenSubagent={onOpenSubagent} />
        </NativeChatSubagentActivityProvider>
      </TooltipProvider>
    )

    // Parallel card renders with static working dot (no spinner)
    expect(container.querySelector('[data-parallel-run-card]')).not.toBeNull()
    expect(container.querySelector('.bg-agent-working')).not.toBeNull()
    expect(container.querySelector('.animate-spin')).toBeNull()

    // Working branch shows its active step inline; completed branch auto-collapses to summary
    expect(screen.getByText(/session\.ts/)).toBeInTheDocument()
    expect(screen.getByText('Refresh happens in two places')).toBeInTheDocument()
    expect(screen.queryByText(/refresh\.ts/)).not.toBeInTheDocument()

    // Clicking the settled branch title toggles its step trail inline
    fireEvent.click(screen.getByRole('button', { name: 'Map token refresh' }))
    expect(screen.getByText(/refresh\.ts/)).toBeInTheDocument()

    // Clicking the open chevron opens the full subagent sheet
    fireEvent.click(screen.getByRole('button', { name: 'Open Map token refresh' }))
    expect(onOpenSubagent).toHaveBeenCalledWith('a2')
  })
})

describe('WorkerDockRoster parallel tree (Phase 2)', () => {
  afterEach(() => {
    cleanup()
  })

  function makeWorker(
    id: string,
    title: string,
    state: WorkerDockRowView['state'],
    extra: Partial<WorkerDockRowView> = {}
  ): WorkerDockRowView {
    return {
      kind: 'worker',
      id,
      dispatchId: `dispatch-${id}`,
      source: 'source-1',
      name: id,
      title,
      model: 'gpt-6.2-sol',
      agent: 'codex',
      state,
      changedAt: Date.now() - 30_000,
      startedAt: Date.now() - 120_000,
      reason: null,
      settlement: null,
      resultId: null,
      stoppable: state === 'running',
      ownerActionsAvailable: true,
      ...extra
    }
  }

  it('renders parallel tree header and connectors when 2+ workers are open', () => {
    const w1 = makeWorker('w1', 'Fix streaming journal', 'running', {
      progressNote: 'Running renderer typecheck',
      progressUpdatedAt: Date.now() - 5_000
    })
    const w2 = makeWorker('w2', 'Split dock read model', 'failed', {
      reason: 'Typecheck failed: 3 errors',
      settlement: 'settled:w2'
    })
    const rows = new Map<string, WorkerDockRowView>([
      [w1.id, w1],
      [w2.id, w2]
    ])

    const { container } = render(
      <TooltipProvider>
        <WorkerDockRoster
          identities={[w1, w2]}
          rows={rows}
          visible
          expanded
          onExpandedChange={() => {}}
          pending={new Set()}
          onOpen={() => {}}
          onAction={() => {}}
          onClearAll={() => {}}
        />
      </TooltipProvider>
    )

    expect(container.querySelector('[data-worker-dock-parallel-header]')).not.toBeNull()
    expect(container.querySelector('[data-worker-dock-parallel-tree="true"]')).not.toBeNull()
    expect(screen.getByText('Running renderer typecheck')).toBeInTheDocument()
    expect(screen.getByText('Typecheck failed: 3 errors')).toBeInTheDocument()
  })

  it('keeps standard single-row layout without parallel tree header for 1 worker', () => {
    const w1 = makeWorker('w1', 'Single worker task', 'running')
    const { container } = render(
      <TooltipProvider>
        <WorkerDockRoster
          identities={[w1]}
          rows={new Map([[w1.id, w1]])}
          visible
          expanded
          onExpandedChange={() => {}}
          pending={new Set()}
          onOpen={() => {}}
          onAction={() => {}}
          onClearAll={() => {}}
        />
      </TooltipProvider>
    )

    expect(container.querySelector('[data-worker-dock-parallel-header]')).toBeNull()
    expect(container.querySelector('[data-worker-dock-parallel-tree="true"]')).toBeNull()
  })
})
