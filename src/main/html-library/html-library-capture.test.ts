import { describe, expect, it } from 'vitest'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import type {
  AgentJournalItemBody,
  AgentJournalRenderItem
} from '../../shared/agent-session/journal/agent-session-journal-types'
import { htmlCandidates } from './html-library-capture'

const item = (body: AgentJournalItemBody): AgentJournalRenderItem => ({
  body,
  itemId: 'one',
  revision: 1,
  sequence: 1,
  observedAt: 1
})

describe('explicit HTML capture candidates', () => {
  it('uses the validated visual grammar and committed attachment path, not a general directory scan', () => {
    const scratch = join(process.cwd(), 'scratch')
    const attachments = join(process.cwd(), 'agent-session-attachments')
    const attachment = join(attachments, 'afbd2322-547f-4b8a-9b51-d8558f8a4f18', 'report.html')
    const workspace = join(process.cwd(), 'workspace')
    const found = htmlCandidates(
      item({
        kind: 'message',
        role: 'assistant',
        blocks: [
          {
            type: 'text',
            text:
              `::orca-visual{file="chart.html"}\n::orca-visual{file="../escape.html"}\n@"${attachment}"\n` +
              '`output.html`'
          }
        ]
      }),
      scratch,
      attachments,
      workspace
    )
    expect(found).toEqual([
      { path: attachment, root: attachments, kind: 'attachment' },
      { path: join(scratch, 'chart.html'), root: scratch, kind: 'visual' },
      { path: join(workspace, 'output.html'), root: workspace, kind: 'session' }
    ])
  })

  it('accepts explicit completed write tools but not arbitrary shell arguments or running tools', () => {
    const root = join(process.cwd(), 'workspace')
    const candidate = (name: string, state: 'completed' | 'running') =>
      htmlCandidates(
        item({ kind: 'tool-call', name, state, input: { file_path: 'report.html' } }),
        root,
        root,
        root
      )
    expect(candidate('Write', 'completed')).toEqual([
      { path: join(root, 'report.html'), root, kind: 'session' }
    ])
    expect(candidate('Write', 'running')).toEqual([])
    expect(candidate('shell', 'completed')).toEqual([])
  })

  it('captures diverse deliveries and rejects runtime files and ordinary source edits', () => {
    const root = join(process.cwd(), 'workspace')
    const paths = [
      'artifacts/report.md',
      'artifacts/chart.png',
      'deliverables/report.pdf',
      'reports/data.csv',
      'outputs/archive.zip'
    ]
    const noise = [
      '.system_generated/report.md',
      'node_modules/report.html',
      'dist/report.pdf',
      'src/index.ts',
      'pnpm-lock.yaml'
    ]
    const candidates = htmlCandidates(
      item({
        kind: 'diff',
        path: '10 files',
        paths: [...paths, ...noise],
        patch: { head: '', byteLength: 0, digest: '', truncated: false }
      }),
      join(root, 'scratch'),
      join(root, 'attachments'),
      root
    )
    expect(candidates.map((candidate) => candidate.path)).toEqual(
      paths.map((path) => join(root, path))
    )
  })

  it('recognizes delivered file links and generated attachment-store images', () => {
    const root = join(process.cwd(), 'workspace')
    const attachments = join(root, 'attachments')
    const outputImage = join(attachments, 'afbd2322-547f-4b8a-9b51-d8558f8a4f18', 'chart.png')
    const pdf = join(root, 'design report.pdf')
    const archive = join(root, 'archive.zip')
    const candidates = htmlCandidates(
      item({
        kind: 'message',
        role: 'assistant',
        blocks: [
          {
            type: 'text',
            text: `[报告](${pathToFileURL(pdf).href}) ${pathToFileURL(archive).href} \`src/index.html\``
          },
          { type: 'image-ref', path: outputImage }
        ]
      }),
      join(root, 'scratch'),
      attachments,
      root
    )
    expect(candidates.map((candidate) => candidate.path)).toEqual([pdf, archive, outputImage])
  })
})
