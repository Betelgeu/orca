import { mkdir, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { app, shell } from 'electron'
import {
  validateForkRepoSlug,
  type ForkUpdateAsset,
  type ForkUpdateDownloadResult
} from '../../../shared/updater/fork-update-settings'

const ALLOWED_DOWNLOAD_HOSTS = new Set([
  'github.com',
  'api.github.com',
  'objects.githubusercontent.com',
  'release-assets.githubusercontent.com'
])

export function isTrustedForkAssetUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl)
    return parsed.protocol === 'https:' && ALLOWED_DOWNLOAD_HOSTS.has(parsed.hostname.toLowerCase())
  } catch {
    return false
  }
}

export async function downloadAndOpenForkReleaseAsset(
  asset: ForkUpdateAsset,
  repoSlug: string,
  headers: Record<string, string>
): Promise<ForkUpdateDownloadResult> {
  if (!isTrustedForkAssetUrl(asset.downloadUrl)) {
    return { ok: false, error: 'Refused untrusted fork release download URL.' }
  }
  const parsedRepo = validateForkRepoSlug(repoSlug)
  if (!parsedRepo.valid) {
    return { ok: false, error: parsedRepo.error }
  }
  const safeName = basename(asset.name).replace(/[^A-Za-z0-9._-]/g, '_')
  if (!safeName || safeName.startsWith('.')) {
    return { ok: false, error: 'Invalid release installer file name.' }
  }
  try {
    const response = await fetch(asset.downloadUrl, { headers, redirect: 'follow' })
    if (!response.ok) {
      return { ok: false, error: `Failed to download installer (HTTP ${response.status}).` }
    }
    const bytes = Buffer.from(await response.arrayBuffer())
    const targetDir = join(app.getPath('downloads'), 'orca-fork-updates')
    await mkdir(targetDir, { recursive: true })
    const savedPath = join(targetDir, safeName)
    await writeFile(savedPath, bytes)
    const openError = await shell.openPath(savedPath)
    if (openError) {
      shell.showItemInFolder(savedPath)
    }
    return { ok: true, savedPath, fileName: safeName, opened: openError === '' }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Failed to download fork release asset.'
    }
  }
}
