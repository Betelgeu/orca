import { dirname } from 'node:path'
import { realpath, stat } from 'node:fs/promises'
import { LOCAL_EXECUTION_HOST_ID } from '../../shared/execution-host/execution-host'
import type { HtmlSource } from '../../shared/html-library/html-library'
import type { HtmlLibraryStore } from './html-library-store'

export class HtmlLibrarySourceMonitor {
  private fingerprints = new Map<string, string>()
  private scanning = false
  private scanOffset = 0

  constructor(private readonly library: HtmlLibraryStore) {}

  async scan(stopped: () => boolean): Promise<void> {
    if (this.scanning) {
      return
    }
    this.scanning = true
    try {
      const { entries } = await this.library.list()
      const sources = new Map<string, HtmlSource>()
      for (const entry of entries) {
        for (const revision of entry.revisions) {
          for (const source of revision.sources) {
            if (
              source.host !== LOCAL_EXECUTION_HOST_ID ||
              source.kind === 'attachment' ||
              source.kind === 'directory'
            ) {
              continue
            }
            const previous = sources.get(source.path)
            if (!previous || previous.observedAt < source.observedAt) {
              sources.set(source.path, source)
            }
          }
        }
      }
      const ordered = [...sources.values()].sort((a, b) => b.observedAt - a.observedAt)
      const offset = this.scanOffset % Math.max(1, ordered.length)
      this.scanOffset = offset + 300
      const next = [...ordered.slice(offset), ...ordered.slice(0, offset)].slice(0, 300)
      for (const source of next) {
        if (stopped()) {
          break
        }
        try {
          if ((await realpath(source.path)) !== source.path) {
            continue
          }
          const current = await stat(source.path)
          const fingerprint = `${current.size}:${current.mtimeMs}`
          if (this.fingerprints.get(source.path) === fingerprint) {
            continue
          }
          await this.library.capture(
            { ...source, messageId: undefined, delivery: false, observedAt: Date.now() },
            dirname(source.path)
          )
          this.fingerprints.set(source.path, fingerprint)
        } catch {
          // Missing source files do not affect their archived snapshots.
        }
      }
      for (const path of this.fingerprints.keys()) {
        if (!sources.has(path)) {
          this.fingerprints.delete(path)
        }
      }
    } finally {
      this.scanning = false
    }
  }
}
