import { readdir, readFile, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { getCursorDesktopStateDbPath } from '../rate-limits/providers/cursor/cursor-auth-paths'
import type { CursorUsageSourceKind } from './types'

export type DiscoveredCursorSource = {
  path: string
  kind: CursorUsageSourceKind
  sessionId?: string
  mtimeMs: number
  size: number
  walStamp: string
}

export type CursorWorkspaceResolution = {
  cwd: string | null
  projectKey: string
  projectLabel: string
}

export function resolveCursorCliRoot(
  env: NodeJS.ProcessEnv = process.env,
  fallbackHome: string = homedir()
): string {
  const configured = env.CURSOR_CONFIG_DIR?.trim()
  if (configured) {
    return resolve(configured)
  }
  const home = env.HOME ?? env.USERPROFILE ?? fallbackHome
  return join(home, '.cursor')
}

export async function getCursorSourceStamp(
  filePath: string,
  includeWal: boolean
): Promise<{ mtimeMs: number; size: number; walStamp: string } | null> {
  try {
    const mainStat = await stat(filePath)
    if (!mainStat.isFile()) {
      return null
    }
    let walStamp = ''
    if (includeWal) {
      try {
        const walStat = await stat(`${filePath}-wal`)
        walStamp = `${walStat.mtimeMs}:${walStat.size}`
      } catch {
        // No active WAL file.
      }
    }
    return {
      mtimeMs: mainStat.mtimeMs,
      size: mainStat.size,
      walStamp
    }
  } catch {
    return null
  }
}

export function parseCursorWorkspaceUri(rawUri: string): CursorWorkspaceResolution | null {
  const trimmed = rawUri.trim()
  if (!trimmed) {
    return null
  }
  if (trimmed.startsWith('file:')) {
    try {
      const url = new URL(trimmed)
      const windows = url.host !== '' || /^\/[A-Za-z](?::|%3[Aa])(?:\/|$)/.test(url.pathname)
      const fsPath = fileURLToPath(url, { windows })
      return {
        cwd: fsPath,
        projectKey: `path:${fsPath}`,
        projectLabel: basename(fsPath) || fsPath
      }
    } catch {
      return null
    }
  }
  if (trimmed.startsWith('vscode-remote://')) {
    try {
      const url = new URL(trimmed)
      const authority = decodeURIComponent(url.host)
      const cleanPath = decodeURIComponent(url.pathname).replace(/\/+$/, '')
      const folderName = cleanPath && cleanPath !== '/' ? basename(cleanPath) : authority
      const sshHost = authority.startsWith('ssh-remote+')
        ? authority.slice('ssh-remote+'.length)
        : null
      const label = sshHost
        ? cleanPath && cleanPath !== '/'
          ? `${folderName} (${sshHost})`
          : sshHost
        : folderName || 'Cursor Remote'
      return {
        cwd: null,
        projectKey: `remote:${authority}${cleanPath}`,
        projectLabel: label
      }
    } catch {
      return null
    }
  }
  if (/^(?:[/\\]|[A-Za-z]:[/\\])/.test(trimmed)) {
    return {
      cwd: trimmed,
      projectKey: `path:${trimmed}`,
      projectLabel: basename(trimmed) || trimmed
    }
  }
  return null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Reads sibling `User/workspaceStorage/<id>/workspace.json` files next to `globalStorage/state.vscdb`. */
export async function readCursorWorkspaceStorageMap(
  stateDbPath: string
): Promise<Map<string, CursorWorkspaceResolution>> {
  const map = new Map<string, CursorWorkspaceResolution>()
  const userDir = dirname(dirname(stateDbPath))
  const workspaceStorageDir = join(userDir, 'workspaceStorage')
  let entries: string[]
  try {
    entries = await readdir(workspaceStorageDir)
  } catch {
    return map
  }
  await Promise.all(
    entries.map(async (workspaceId) => {
      try {
        const raw = await readFile(join(workspaceStorageDir, workspaceId, 'workspace.json'), 'utf8')
        const parsed: unknown = JSON.parse(raw)
        if (!isRecord(parsed)) {
          return
        }
        const uri =
          typeof parsed.folder === 'string'
            ? parsed.folder
            : typeof parsed.workspace === 'string'
              ? parsed.workspace
              : null
        if (!uri) {
          return
        }
        const resolved = parseCursorWorkspaceUri(uri)
        if (resolved) {
          map.set(workspaceId, resolved)
        }
      } catch {
        // Ignore unreadable workspace.json entries.
      }
    })
  )
  return map
}

export function compareCursorSourcePriority(
  left: Pick<DiscoveredCursorSource, 'kind' | 'path'>,
  right: Pick<DiscoveredCursorSource, 'kind' | 'path'>
): number {
  const rank: Record<CursorUsageSourceKind, number> = {
    'state-db': 0,
    'acp-session': 1,
    transcript: 2
  }
  return rank[left.kind] - rank[right.kind] || left.path.localeCompare(right.path)
}

export async function discoverCursorUsageSources(
  options: {
    stateDbPaths?: readonly string[]
    cliRoot?: string
  } = {}
): Promise<DiscoveredCursorSource[]> {
  const sources: DiscoveredCursorSource[] = []
  const seenPaths = new Set<string>()
  const addSource = (source: DiscoveredCursorSource): void => {
    const key = process.platform === 'win32' ? source.path.toLowerCase() : source.path
    if (!seenPaths.has(key)) {
      seenPaths.add(key)
      sources.push(source)
    }
  }

  const stateDbCandidates = options.stateDbPaths
    ? [...options.stateDbPaths]
    : [getCursorDesktopStateDbPath()]
  for (const dbPath of stateDbCandidates) {
    const stamp = await getCursorSourceStamp(dbPath, true)
    if (stamp) {
      addSource({ path: dbPath, kind: 'state-db', ...stamp })
    }
  }

  const cliRoot = options.cliRoot ?? resolveCursorCliRoot()
  const acpDir = join(cliRoot, 'acp-sessions')
  try {
    const sessionDirs = await readdir(acpDir)
    for (const sessionId of sessionDirs.sort()) {
      const dbPath = join(acpDir, sessionId, 'store.db')
      const stamp = await getCursorSourceStamp(dbPath, true)
      if (stamp) {
        addSource({ path: dbPath, kind: 'acp-session', sessionId, ...stamp })
      }
    }
  } catch {
    // No Cursor ACP sessions directory.
  }

  const projectsDir = join(cliRoot, 'projects')
  try {
    const projectDirs = await readdir(projectsDir)
    for (const projectSlug of projectDirs.sort()) {
      const transcriptsDir = join(projectsDir, projectSlug, 'agent-transcripts')
      let sessionEntries: string[]
      try {
        sessionEntries = await readdir(transcriptsDir)
      } catch {
        continue
      }
      for (const sessionId of sessionEntries.sort()) {
        const jsonlPath = join(transcriptsDir, sessionId, `${sessionId}.jsonl`)
        const stamp = await getCursorSourceStamp(jsonlPath, false)
        if (stamp) {
          addSource({ path: jsonlPath, kind: 'transcript', sessionId, ...stamp })
        }
      }
    }
  } catch {
    // No Cursor projects transcripts directory.
  }

  return sources.sort(compareCursorSourcePriority)
}
