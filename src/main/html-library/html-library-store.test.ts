import {
  mkdtemp,
  mkdir,
  readFile,
  readdir,
  realpath,
  rm,
  symlink,
  writeFile
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { HtmlLibraryStore } from './html-library-store'
import { readLibraryHtml } from './html-library-snapshot'
import { HtmlLibrarySourceMonitor } from './html-library-source-monitor'
import { scanWorkspaceDeliverables } from './artifact-workspace-scan'

describe('HTML library durable state', () => {
  let root: string
  let sources: string
  let library: HtmlLibraryStore

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'orca-html-library-'))
    sources = join(root, 'sources')
    await mkdir(sources)
    library = new HtmlLibraryStore(join(root, 'library'))
  })
  afterEach(async () => {
    await rm(root, { recursive: true, force: true })
  })

  const capture = (path: string, observedAt: number, sessionId: string) =>
    library.capture({ host: 'local', path, kind: 'session', observedAt, sessionId }, sources)

  it('reopens an index with retired metadata, preserving snapshots and opaque fields on save', async () => {
    const path = join(sources, 'report.html')
    const original = '<title>Report</title><h1>Kept snapshot</h1>'
    await writeFile(path, original)
    await capture(path, 1, 'chat-a')
    const entry = (await library.list()).entries[0]
    const indexPath = join(library.root, 'index.json')
    const index = JSON.parse(await readFile(indexPath, 'utf8'))
    delete index.entries[0].revisions[0].category
    delete index.entries[0].revisions[0].filename
    Object.assign(index.entries[0], {
      tags: ['design'],
      tagSources: [{ tag: 'design', source: 'manual' }],
      suppressedTags: ['draft']
    })
    Object.assign(index.entries[0].revisions[0].sources[0], { turnId: 'turn-a', itemUid: 'item-a' })
    await writeFile(indexPath, JSON.stringify(index))
    library = new HtmlLibraryStore(library.root)
    expect((await library.list()).entries).toMatchObject([{ id: entry.id, tags: ['design'] }])
    await library.action({ kind: 'update', id: entry.id, metadata: { favorite: true } })
    expect((await library.read(entry.revisions[0].hash)).html).toBe(original)
    expect(JSON.parse(await readFile(indexPath, 'utf8')).entries[0]).toMatchObject({
      ...index.entries[0],
      favorite: true
    })
  })

  it('archives binary and text artifacts without decoding or losing bytes and deduplicates matching content', async () => {
    const files = [
      ['report.htm', Buffer.from('<h1>Report</h1>'), 'html'],
      ['chart.png', Buffer.from([137, 80, 78, 71, 0, 1]), 'image'],
      ['summary.md', Buffer.from('# Summary'), 'document'],
      ['metrics.csv', Buffer.from('name,value\nlatency,7'), 'document'],
      ['document.pdf', Buffer.from('%PDF-1.7\n'), 'document'],
      ['archive.zip', Buffer.from([80, 75, 0, 1]), 'other']
    ] as const
    for (const [name, bytes] of files) {
      const path = join(sources, name)
      await writeFile(path, bytes)
      await capture(path, 1, 'a')
      await capture(path, 2, 'b')
    }
    library = new HtmlLibraryStore(library.root)
    const { entries } = await library.list()
    expect(entries.map((e) => e.revisions[0].category)).toEqual(files.map((f) => f[2]))
    expect(await readdir(join(library.root, 'blobs'))).toHaveLength(files.length)
    for (const [index, entry] of entries.entries()) {
      expect((await library.downloadSnapshot(entry.id)).bytes).toEqual(files[index][1])
      expect(entry.revisions[0].sources).toHaveLength(2)
    }
    await expect(library.read(entries[1].revisions[0].hash)).rejects.toThrow()
    expect(await library.readPreview(entries[2].revisions[0].hash)).toEqual({
      content: '# Summary',
      mime: 'text/markdown'
    })
  })

  it('discovers shell-created artifacts from bounded delivery folders without walking source or runtime directories', async () => {
    const deliverable = join(sources, 'artifacts', 'final', 'report.md')
    const sourceCode = join(sources, 'src', 'report.md')
    const runtimeFile = join(sources, 'artifacts', '.system_generated', 'debug.md')
    for (const path of [deliverable, sourceCode, runtimeFile]) {
      await mkdir(dirname(path), { recursive: true })
      await writeFile(path, '# Report')
    }
    const files = await scanWorkspaceDeliverables(sources, 0)
    expect(files.map((file) => file.path)).toEqual([await realpath(deliverable)])
    await library.capture({ ...files[0], host: 'local', kind: 'directory' }, sources)
    expect((await library.list()).entries[0].revisions[0].category).toBe('document')
  })

  it('exports only verified bytes belonging to the requested entry even after the source changes', async () => {
    const path = join(sources, 'original.html')
    const original = Buffer.from('<title>CON.html</title><h1>Original</h1>')
    await writeFile(path, original)
    await capture(path, 1, 'a')
    const entry = (await library.list()).entries[0]
    const hash = entry.revisions[0].hash
    await writeFile(path, '<h1>Changed</h1>')
    await library.action({ kind: 'update', id: entry.id, metadata: { title: 'CON.html' } })
    expect(await library.downloadSnapshot(entry.id, hash)).toEqual({
      bytes: original,
      filename: '_CON.html'
    })
    await library.action({
      kind: 'update',
      id: entry.id,
      metadata: { title: 'RFC: 设计.html.html. ' }
    })
    expect((await library.downloadSnapshot(entry.id)).filename).toBe('RFC_ 设计.html')
    await expect(library.downloadSnapshot('other-entry', hash)).rejects.toThrow()
    await writeFile(join(library.root, 'blobs', `${hash}.html`), 'tampered')
    await expect(library.downloadSnapshot(entry.id, hash)).rejects.toThrow('integrity')
  })

  it('shares exact bytes but preserves edits, provenance, hidden state and source files through restart', async () => {
    const first = join(sources, 'first.html')
    const second = join(sources, 'copy.html')
    const original = '<title>Report</title><h1>Original</h1>'
    await writeFile(first, original)
    await writeFile(second, original)
    await Promise.all([capture(first, 1, 'a'), capture(second, 2, 'b')])
    let { entries } = await library.list()
    expect(entries).toHaveLength(1)
    const entry = entries[0]
    expect(entry.revisions[0].sources.map((s) => s.sessionId)).toEqual(['a', 'b'])
    expect(await readdir(join(library.root, 'blobs'))).toHaveLength(1)
    const updated = '<title>Report</title><h1>Updated</h1>'
    await writeFile(first, updated)
    await new HtmlLibrarySourceMonitor(library).scan(() => false)
    await library.action({
      kind: 'update',
      id: entry.id,
      metadata: { hidden: true, title: 'My title' }
    })
    library = new HtmlLibraryStore(library.root)
    await capture(first, 4, 'a')
    ;({ entries } = await library.list())
    expect(entries).toHaveLength(1)
    expect(entries[0]).toMatchObject({ id: entry.id, hidden: true, title: 'My title' })
    expect(entries[0].revisions).toHaveLength(2)
    expect((await library.read(entry.revisions[0].hash)).html).toBe(original)
    expect(await readFile(first, 'utf8')).toBe(updated)
    expect(await readdir(join(library.root, 'blobs'))).toHaveLength(2)
  })

  it('merges and splits revisions without losing either snapshot and preserves manual fields', async () => {
    const first = join(sources, 'first.html')
    const second = join(sources, 'second.html')
    await writeFile(first, '<title>Report</title><h1>A</h1>')
    await writeFile(second, '<title>Report</title><h1>B</h1>')
    await capture(first, 1, 'a')
    await capture(second, 2, 'b')
    const [a, b] = (await library.list()).entries
    await library.action({ kind: 'merge', first: a.id, second: b.id })
    const merged = (await library.list()).entries
    expect(merged).toHaveLength(1)
    expect(merged[0].revisions.map((r) => r.hash)).toEqual([
      a.revisions[0].hash,
      b.revisions[0].hash
    ])
    await library.action({ kind: 'undo' })
    expect((await library.list()).entries.map((e) => e.id)).toEqual([a.id, b.id])
    await library.action({ kind: 'merge', first: a.id, second: b.id })
    await library.action({ kind: 'split', id: a.id, hash: b.revisions[0].hash })
    expect((await library.list()).entries).toHaveLength(2)
    await library.action({
      kind: 'update',
      id: a.id,
      metadata: { title: 'Manual', summary: 'Mine', tags: ['keep'], group: 'notes', pinned: true }
    })
    await library.organizeRevision(a.revisions[0].hash, async () => ({
      title: 'AI',
      summary: 'AI',
      tags: ['AI']
    }))
    expect((await library.list()).entries.find((e) => e.id === a.id)).toMatchObject({
      title: 'Manual',
      summary: 'Mine',
      tags: ['keep'],
      group: 'notes',
      pinned: true
    })
  })

  it('undoes a batch metadata update as one transaction', async () => {
    const first = join(sources, 'first.html')
    const second = join(sources, 'second.html')
    await writeFile(first, '<title>First</title>')
    await writeFile(second, '<title>Second</title>')
    await capture(first, 1, 'a')
    await capture(second, 2, 'b')
    const { entries } = await library.list()
    const ids = entries.map((entry) => entry.id)
    await library.action({ kind: 'updateMany', ids, metadata: { hidden: true, favorite: true } })
    expect((await library.list()).entries.map((entry) => [entry.hidden, entry.favorite])).toEqual([
      [true, true],
      [true, true]
    ])
    await library.action({ kind: 'undo' })
    expect((await library.list()).entries.map((entry) => [entry.hidden, entry.favorite])).toEqual([
      [false, false],
      [false, false]
    ])
  })

  it('rejects paths escaping authorized roots and arbitrary blob keys', async () => {
    const outside = join(root, 'outside.html')
    await writeFile(outside, '<h1>private</h1>')
    await expect(readLibraryHtml(outside, sources)).rejects.toThrow('outside')
    if (process.platform !== 'win32') {
      const link = join(sources, 'link.html')
      await symlink(outside, link)
      await expect(readLibraryHtml(link, sources)).rejects.toThrow('outside')
    }
    await expect(library.read('../outside')).rejects.toThrow('Unknown HTML revision')
  })
})
