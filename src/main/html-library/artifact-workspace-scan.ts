import { lstat, readdir, realpath } from 'node:fs/promises'
import { homedir } from 'node:os'
import { isAbsolute, join, parse, resolve } from 'node:path'
import { isNoise } from './artifact-candidates'
import { artifactCategory } from '../../shared/html-library/html-library'

const DELIVERABLE_FOLDERS = [
  'artifact',
  'artifacts',
  'deliverable',
  'deliverables',
  'reports',
  'screenshots',
  'outputs'
]
const MAX_FILES = 200
const MAX_DIRECTORIES = 40

export async function scanWorkspaceDeliverables(
  root: string | undefined,
  notBefore: number
): Promise<{ path: string; observedAt: number }[]> {
  if (
    !root ||
    !isAbsolute(root) ||
    resolve(root) === resolve(homedir()) ||
    resolve(root) === parse(root).root
  ) {
    return []
  }
  const canonical = await realpath(root).catch(() => undefined)
  const canonicalHome = await realpath(homedir()).catch(() => resolve(homedir()))
  if (!canonical || canonical === canonicalHome || canonical === parse(canonical).root) {
    return []
  }
  const pending = DELIVERABLE_FOLDERS.map((name) => ({ path: join(canonical, name), depth: 0 }))
  const files: { path: string; observedAt: number }[] = []
  for (
    let scanned = 0;
    pending.length && scanned < MAX_DIRECTORIES && files.length < MAX_FILES;
    scanned++
  ) {
    const { path, depth } = pending.shift()!
    const info = await lstat(path).catch(() => null)
    if (!info?.isDirectory() || info.isSymbolicLink()) {
      continue
    }
    const entries = await readdir(path, { withFileTypes: true }).catch(() => [])
    for (const entry of entries.slice(0, MAX_FILES)) {
      if (isNoise(entry.name) || files.length >= MAX_FILES) {
        continue
      }
      const child = join(path, entry.name)
      if (entry.isDirectory() && depth < 2 && pending.length < MAX_DIRECTORIES) {
        pending.push({ path: child, depth: depth + 1 })
      } else if (
        entry.isFile() &&
        (artifactCategory(entry.name) !== 'other' ||
          /\.(zip|tar|gz|7z|rar|docx?|xlsx?|pptx?|diff|patch|mp[34]|wav|ogg|mov|webm)$/i.test(
            entry.name
          ))
      ) {
        const stat = await lstat(child).catch(() => null)
        if (stat?.isFile() && !stat.isSymbolicLink() && stat.mtimeMs >= notBefore) {
          files.push({ path: child, observedAt: stat.mtimeMs })
        }
      }
    }
  }
  return files
}
