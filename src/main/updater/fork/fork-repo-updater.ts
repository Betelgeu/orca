import { runProcess } from '@orca/process-host'
import {
  compareSemverTags,
  isBranchCommitAhead,
  selectPlatformReleaseAsset
} from '../../../shared/updater/fork-update-matching'
import {
  validateForkBranchName,
  validateForkRepoSlug,
  type ForkUpdateAsset,
  type ForkUpdateCheckResult,
  type ForkUpdateDownloadResult,
  type ResolvedForkUpdateSettings
} from '../../../shared/updater/fork-update-settings'
import {
  downloadAndOpenForkReleaseAsset as downloadAssetWithHeaders,
  isTrustedForkAssetUrl
} from './fork-repo-asset-download'

export { isTrustedForkAssetUrl }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function readString(record: Record<string, unknown>, key: string): string | null {
  const val = record[key]
  return typeof val === 'string' ? val : null
}

let cachedGhToken: { value: string | null; expiresAt: number } | null = null

async function resolveGitHubAuthToken(): Promise<string | null> {
  const envToken = process.env.GITHUB_TOKEN?.trim() || process.env.GH_TOKEN?.trim()
  if (envToken) {
    return envToken
  }
  const now = Date.now()
  if (cachedGhToken && cachedGhToken.expiresAt > now) {
    return cachedGhToken.value
  }
  try {
    const result = await runProcess({ program: 'gh', args: ['auth', 'token'], timeoutMs: 3000 })
    const token = result.code === 0 ? result.stdout.trim() || null : null
    cachedGhToken = { value: token, expiresAt: now + 5 * 60_000 }
    return token
  } catch {
    cachedGhToken = { value: null, expiresAt: now + 60_000 }
    return null
  }
}

async function resolveCurrentBuildCommit(): Promise<string | null> {
  const envCommit = process.env.ORCA_BUILD_COMMIT?.trim() || process.env.GIT_COMMIT?.trim()
  if (envCommit) {
    return envCommit
  }
  try {
    const result = await runProcess({
      program: 'git',
      args: ['rev-parse', 'HEAD'],
      cwd: process.cwd(),
      timeoutMs: 2000
    })
    return result.code === 0 ? result.stdout.trim() || null : null
  } catch {
    return null
  }
}

function buildGitHubHeaders(token: string | null): Record<string, string> {
  return {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'Orca-Fork-Updater',
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  }
}

export type ForkUpdateCheckOptions = {
  currentVersion: string
  currentCommit?: string | null
  platform?: NodeJS.Platform
  arch?: string
  fetchFn?: (
    url: string,
    init?: RequestInit
  ) => Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }>
  token?: string | null
}

function parseReleaseAssets(rawAssets: unknown): ForkUpdateAsset[] {
  if (!Array.isArray(rawAssets)) {
    return []
  }
  const assets: ForkUpdateAsset[] = []
  for (const item of rawAssets) {
    if (!isRecord(item)) {
      continue
    }
    const name = readString(item, 'name')
    const downloadUrl = readString(item, 'browser_download_url')
    if (name && downloadUrl) {
      assets.push({
        name,
        downloadUrl,
        sizeBytes: typeof item.size === 'number' ? item.size : 0,
        contentType: readString(item, 'content_type') ?? 'application/octet-stream'
      })
    }
  }
  return assets
}

export async function checkForkRepositoryUpdate(
  config: ResolvedForkUpdateSettings,
  options: ForkUpdateCheckOptions
): Promise<ForkUpdateCheckResult> {
  if (config.updateSource === 'official') {
    return { ok: true, source: 'official', delegatedToOfficial: true }
  }

  const parsed = validateForkRepoSlug(config.forkUpdateRepo)
  if (!parsed.valid) {
    return { ok: false, source: 'fork', repo: config.forkUpdateRepo, error: parsed.error }
  }

  const fetchImpl = options.fetchFn ?? fetch
  const token = options.token !== undefined ? options.token : await resolveGitHubAuthToken()
  const headers = buildGitHubHeaders(token)

  if (config.forkUpdateChannel === 'branch') {
    if (!validateForkBranchName(config.forkUpdateBranch)) {
      return {
        ok: false,
        source: 'fork',
        repo: parsed.slug,
        error: 'Invalid target branch name.'
      }
    }
    const url = `https://api.github.com/repos/${parsed.owner}/${parsed.repo}/commits/${encodeURIComponent(config.forkUpdateBranch)}`
    try {
      const response = await fetchImpl(url, { headers })
      if (!response.ok) {
        return {
          ok: false,
          source: 'fork',
          repo: parsed.slug,
          error: `GitHub API returned ${response.status} while checking branch ${config.forkUpdateBranch}.`
        }
      }
      const rawData: unknown = await response.json()
      const data = isRecord(rawData) ? rawData : {}
      const latestCommit = readString(data, 'sha')?.trim() ?? ''
      if (!latestCommit) {
        return {
          ok: false,
          source: 'fork',
          repo: parsed.slug,
          error: 'Branch commit response did not contain a commit SHA.'
        }
      }
      const commitObj = isRecord(data.commit) ? data.commit : {}
      const authorObj = isRecord(commitObj.author) ? commitObj.author : {}
      const currentCommit =
        options.currentCommit !== undefined
          ? options.currentCommit
          : await resolveCurrentBuildCommit()
      const shortSha = latestCommit.slice(0, 8)
      const currentShort = currentCommit ? currentCommit.slice(0, 8) : null
      const updateAvailable = isBranchCommitAhead(currentCommit, latestCommit)
      const rawMsg = readString(commitObj, 'message') ?? ''
      const commitMessage = rawMsg.split('\n')[0]?.trim() || shortSha
      const commitUrl =
        readString(data, 'html_url') || `https://github.com/${parsed.slug}/commit/${latestCommit}`
      const compareUrl =
        currentShort && updateAvailable
          ? `https://github.com/${parsed.slug}/compare/${currentShort}...${shortSha}`
          : null

      return {
        ok: true,
        source: 'fork',
        channel: 'branch',
        repo: parsed.slug,
        branch: config.forkUpdateBranch,
        currentCommit,
        latestCommit,
        shortSha,
        commitMessage,
        commitDate: readString(authorObj, 'date'),
        authorName: readString(authorObj, 'name'),
        commitUrl,
        compareUrl,
        updateAvailable
      }
    } catch (error) {
      return {
        ok: false,
        source: 'fork',
        repo: parsed.slug,
        error: error instanceof Error ? error.message : 'Failed to query fork branch.'
      }
    }
  }

  const releasesUrl = `https://api.github.com/repos/${parsed.owner}/${parsed.repo}/releases?per_page=20`
  try {
    const response = await fetchImpl(releasesUrl, { headers })
    if (!response.ok) {
      return {
        ok: false,
        source: 'fork',
        repo: parsed.slug,
        error: `GitHub API returned ${response.status} while checking releases for ${parsed.slug}.`
      }
    }
    const rawItems: unknown = await response.json()
    const items = Array.isArray(rawItems) ? rawItems : []
    const latest = items.find(
      (item): item is Record<string, unknown> =>
        isRecord(item) &&
        item.draft !== true &&
        typeof item.tag_name === 'string' &&
        item.tag_name.trim().length > 0 &&
        (config.forkUpdateIncludePrereleases || item.prerelease !== true)
    )
    const rawTag = latest ? readString(latest, 'tag_name')?.trim() : null
    if (!latest || !rawTag) {
      return {
        ok: false,
        source: 'fork',
        repo: parsed.slug,
        error: `No matching releases found in ${parsed.slug}.`
      }
    }

    const assets = parseReleaseAssets(latest.assets)
    const matchedAsset = selectPlatformReleaseAsset(
      assets,
      options.platform ?? process.platform,
      options.arch ?? process.arch
    )
    const latestVersion = rawTag.replace(/^v/i, '')
    const updateAvailable = compareSemverTags(options.currentVersion, rawTag) > 0

    return {
      ok: true,
      source: 'fork',
      channel: 'releases',
      repo: parsed.slug,
      currentVersion: options.currentVersion,
      latestVersion,
      tagName: rawTag,
      releaseName: readString(latest, 'name')?.trim() || rawTag,
      releaseUrl: readString(latest, 'html_url') || `https://github.com/${parsed.slug}/releases`,
      publishedAt: readString(latest, 'published_at'),
      isPrerelease: latest.prerelease === true,
      updateAvailable,
      matchedAsset,
      notes: (readString(latest, 'body') ?? '').trim().slice(0, 1200)
    }
  } catch (error) {
    return {
      ok: false,
      source: 'fork',
      repo: parsed.slug,
      error: error instanceof Error ? error.message : 'Failed to query fork releases.'
    }
  }
}

export async function downloadAndOpenForkReleaseAsset(
  asset: ForkUpdateAsset,
  repoSlug: string
): Promise<ForkUpdateDownloadResult> {
  const token = await resolveGitHubAuthToken()
  return downloadAssetWithHeaders(asset, repoSlug, buildGitHubHeaders(token))
}
