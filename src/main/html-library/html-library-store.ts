import { randomUUID } from 'node:crypto'
import { lstat, mkdir, readFile, realpath, rename, rm, writeFile } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import type { AgentJournalCursor } from '../../shared/agent-session/journal/agent-session-journal-identity'
import type {
  HtmlLibraryAction,
  HtmlLibrarySnapshot,
  HtmlRevision,
  HtmlSource
} from '../../shared/html-library/html-library'
import { revisionCategory } from '../../shared/html-library/html-library'
import { describeArtifact, digest, readLibraryArtifact } from './html-library-snapshot'
import { downloadFilename } from './artifact-download-filename'
import { artifactPreviewMime } from './artifact-preview-mime'
import { htmlLibraryIndexSchema } from './html-library-index-schema'

const HASH = /^[a-f0-9]{64}$/
import {
  applyLibraryAction,
  combineRevision,
  librarySnapshot,
  newEntry,
  type Index,
  type Organization
} from './html-library-index'

async function atomicWrite(path: string, bytes: Buffer | string): Promise<void> {
  const tmp = join(dirname(path), `.${randomUUID()}.tmp`)
  try {
    await writeFile(tmp, bytes, { mode: 0o600, flag: 'wx' })
    await rename(tmp, path)
  } finally {
    await rm(tmp, { force: true })
  }
}

export class HtmlLibraryStore {
  private index: Index | undefined
  private undo: Pick<Index, 'entries' | 'ignored'> | undefined
  private tail: Promise<unknown> = Promise.resolve()
  private listeners = new Set<(newHashes: string[]) => void>()

  constructor(readonly root: string) {}

  onChanged(listener: (newHashes: string[]) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private run<T>(work: (index: Index) => Promise<T>): Promise<T> {
    const task = this.tail.then(async () => {
      if (!this.index) {
        await mkdir(join(this.root, 'blobs'), { recursive: true, mode: 0o700 })
        try {
          this.index = htmlLibraryIndexSchema.parse(
            JSON.parse(await readFile(join(this.root, 'index.json'), 'utf8'))
          )
        } catch (error) {
          if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) {
            throw error
          }
          this.index = { entries: [], ignored: [], directories: [], cursors: {} }
        }
      }
      return work(this.index)
    })
    this.tail = task.catch(() => {})
    return task
  }

  private async save(next: Index): Promise<void> {
    await atomicWrite(join(this.root, 'index.json'), JSON.stringify(next))
    const changed = this.index?.entries !== next.entries
    const oldHashes = changed
      ? new Set(
          this.index?.entries.flatMap((entry) => entry.revisions.map((revision) => revision.hash))
        )
      : undefined
    this.index = next
    if (oldHashes) {
      const newHashes = [
        ...new Set(
          next.entries.flatMap((entry) => entry.revisions.map((revision) => revision.hash))
        )
      ].filter((hash) => !oldHashes.has(hash))
      for (const listener of this.listeners) {
        listener(newHashes)
      }
    }
  }

  async organizeRevision(
    hash: string,
    generate: (revision: HtmlRevision) => Promise<Organization | null>
  ): Promise<void> {
    const key = `${hash}:v1`
    const work = await this.run(async (index) => {
      const revision = index.entries.flatMap((e) => e.revisions).find((r) => r.hash === hash)
      return revision
        ? { revision: structuredClone(revision), cached: index.organized?.[key] }
        : null
    })
    if (!work) {
      return
    }
    const result = work.cached ?? (await generate(work.revision))
    if (!result) {
      return
    }
    await this.run(async (index) => {
      const next = structuredClone(index)
      next.organized = { ...next.organized, [key]: result }
      for (const entry of next.entries) {
        for (const revision of entry.revisions) {
          if (revision.hash !== hash) {
            continue
          }
          revision.suggestedTitle = result.title
          revision.suggestedSummary = result.summary
          revision.suggestedTags = result.tags
          if (!entry.tagsEdited && entry.revisions.at(-1) === revision) {
            entry.tags = result.tags
          }
        }
      }
      await this.save(next)
    })
  }

  list(): Promise<HtmlLibrarySnapshot> {
    return this.run(async (index) => librarySnapshot(index))
  }

  cursor(sessionId: string): Promise<AgentJournalCursor | undefined> {
    return this.run(async (index) => index.artifactCursors?.[sessionId])
  }

  setCursor(sessionId: string, cursor: AgentJournalCursor): Promise<void> {
    return this.run(async (index) => {
      const previous = index.artifactCursors?.[sessionId]
      if (previous?.epoch === cursor.epoch && previous.sequence === cursor.sequence) {
        return
      }
      await this.save({
        ...index,
        artifactCursors: { ...index.artifactCursors, [sessionId]: cursor }
      })
    })
  }

  capture(source: HtmlSource, root?: string): Promise<void> {
    return this.run(async (index) => {
      const file = await readLibraryArtifact(source.path, root)
      const revision = await describeArtifact(file.bytes, { ...source, path: file.path })
      const next = structuredClone(index)
      const samePath = next.entries
        .flatMap((entry) =>
          entry.revisions.flatMap((r) =>
            r.sources
              .filter((s) => s.host === source.host && s.path === file.path)
              .map((s) => ({ entry, observedAt: s.observedAt }))
          )
        )
        .sort((a, b) => b.observedAt - a.observedAt)[0]?.entry
      const identical = next.entries.find((entry) =>
        entry.revisions.some((r) => r.hash === revision.hash)
      )
      const entry = samePath ?? identical
      const existing = entry?.revisions.find((r) => r.hash === revision.hash)
      if (existing) {
        const count = existing.sources.length
        combineRevision(existing, revision)
        if (count === existing.sources.length) {
          return
        }
      } else {
        if (!identical) {
          const suffix = revisionCategory(revision) === 'html' ? 'html' : 'blob'
          await atomicWrite(join(this.root, 'blobs', `${revision.hash}.${suffix}`), file.bytes)
        }
        if (entry) {
          entry.revisions.push(revision)
          entry.updatedAt = revision.createdAt
        } else {
          next.entries.push(newEntry(revision))
        }
      }
      await this.save(next)
    })
  }

  addDirectory(path: string): Promise<void> {
    return this.run(async (index) => {
      const directory = await realpath(path)
      if (!(await lstat(directory)).isDirectory()) {
        throw new Error('Expected directory')
      }
      if (!index.directories.includes(directory)) {
        await this.save({ ...index, directories: [...index.directories, directory] })
      }
    })
  }

  read(hash: string): Promise<{ html: string; path: string; revision: string }> {
    return this.run(async (index) => {
      const revision = index.entries.flatMap((e) => e.revisions).find((r) => r.hash === hash)
      if (!revision || revisionCategory(revision) !== 'html') {
        throw new Error('Unknown HTML revision')
      }
      const { bytes, path } = await this.verifiedSnapshot(hash)
      return { html: bytes.toString('utf8'), path, revision: hash }
    })
  }

  private async verifiedSnapshot(hash: string): Promise<{ bytes: Buffer; path: string }> {
    if (!HASH.test(hash)) {
      throw new Error('Unknown HTML revision')
    }
    const root = join(this.root, 'blobs')
    const path = await lstat(join(root, `${hash}.html`)).then(
      () => join(root, `${hash}.html`),
      (error: NodeJS.ErrnoException) => {
        if (error.code !== 'ENOENT') {
          throw error
        }
        return join(root, `${hash}.blob`)
      }
    )
    const { bytes } = await readLibraryArtifact(path, root, false)
    if (digest(bytes) !== hash) {
      throw new Error('HTML snapshot integrity check failed')
    }
    return { bytes, path }
  }

  snapshotPath(hash: string): Promise<string> {
    return this.run(async (index) => {
      if (!index.entries.some((e) => e.revisions.some((r) => r.hash === hash))) {
        throw new Error('Unknown artifact')
      }
      return (await this.verifiedSnapshot(hash)).path
    })
  }

  readPreview(hash: string): Promise<{ content: string; mime: string } | null> {
    return this.run(async (index) => {
      const revision = index.entries.flatMap((e) => e.revisions).find((r) => r.hash === hash)
      if (!revision || revision.size > 16 * 1024 * 1024) {
        return null
      }
      const mime = artifactPreviewMime(revision)
      if (!mime) {
        return null
      }
      const { bytes } = await this.verifiedSnapshot(hash)
      if (mime.startsWith('text/')) {
        return { content: bytes.subarray(0, 512 * 1024).toString('utf8'), mime }
      }
      return { content: bytes.toString('base64'), mime }
    })
  }

  downloadSnapshot(id: string, hash?: string): Promise<{ bytes: Buffer; filename: string }> {
    return this.run(async (index) => {
      const entry = index.entries.find((e) => e.id === id)
      const revision =
        hash === undefined ? entry?.revisions.at(-1) : entry?.revisions.find((r) => r.hash === hash)
      if (!entry || !revision) {
        throw new Error('Unknown HTML revision')
      }
      const { bytes } = await this.verifiedSnapshot(revision.hash)
      return {
        bytes,
        filename:
          revisionCategory(revision) !== 'html'
            ? basename(revision.filename ?? revision.sources[0].path).replace(
                /[\\/:*?"<>|\p{Cc}\p{Cf}]/gu,
                '_'
              )
            : downloadFilename(
                entry.title,
                revision.suggestedTitle,
                revision.title,
                revision.sources[0]?.path.split(/[\\/]/).at(-1)
              )
      }
    })
  }

  action(action: HtmlLibraryAction): Promise<HtmlLibrarySnapshot> {
    return this.run(async (index) => {
      const next = applyLibraryAction(index, action, this.undo)
      const undo =
        action.kind === 'undo'
          ? undefined
          : structuredClone({ entries: index.entries, ignored: index.ignored })
      await this.save(next)
      this.undo = undo
      return librarySnapshot(next)
    })
  }
}
