export const ORCA_UPDATE_SOURCES = ['official', 'fork'] as const
export type OrcaUpdateSource = (typeof ORCA_UPDATE_SOURCES)[number]

export const FORK_UPDATE_CHANNELS = ['releases', 'branch'] as const
export type ForkUpdateChannel = (typeof FORK_UPDATE_CHANNELS)[number]

export const DEFAULT_FORK_UPDATE_REPO = 'Betelgeu/orca'
export const DEFAULT_FORK_UPDATE_BRANCH = 'Betelgeu/agy-powertools'

export type ForkUpdateGlobalSettings = {
  /** 'official' delegates to Orca's official auto-updater; 'fork' checks a user-configured GitHub fork. */
  updateSource?: OrcaUpdateSource
  /** GitHub fork repository slug in `owner/repo` format (default: Betelgeu/orca). */
  forkUpdateRepo?: string
  /** Check GitHub Releases or latest commits on a target branch. */
  forkUpdateChannel?: ForkUpdateChannel
  /** Target branch name when `forkUpdateChannel === 'branch'`. */
  forkUpdateBranch?: string
  /** Include GitHub prereleases when `forkUpdateChannel === 'releases'`. */
  forkUpdateIncludePrereleases?: boolean
}

export type ResolvedForkUpdateSettings = {
  updateSource: OrcaUpdateSource
  forkUpdateRepo: string
  forkUpdateChannel: ForkUpdateChannel
  forkUpdateBranch: string
  forkUpdateIncludePrereleases: boolean
}

export type ForkUpdateAsset = {
  name: string
  downloadUrl: string
  sizeBytes: number
  contentType: string
}

export type ForkUpdateCheckResult =
  | {
      ok: true
      source: 'official'
      delegatedToOfficial: true
    }
  | {
      ok: true
      source: 'fork'
      channel: 'releases'
      repo: string
      currentVersion: string
      latestVersion: string
      tagName: string
      releaseName: string
      releaseUrl: string
      publishedAt: string | null
      isPrerelease: boolean
      updateAvailable: boolean
      matchedAsset: ForkUpdateAsset | null
      notes: string
    }
  | {
      ok: true
      source: 'fork'
      channel: 'branch'
      repo: string
      branch: string
      currentCommit: string | null
      latestCommit: string
      shortSha: string
      commitMessage: string
      commitDate: string | null
      authorName: string | null
      commitUrl: string
      compareUrl: string | null
      updateAvailable: boolean
    }
  | {
      ok: false
      source: 'fork'
      repo: string
      error: string
    }

export type ForkUpdateDownloadResult =
  | {
      ok: true
      savedPath: string
      fileName: string
      opened: boolean
    }
  | {
      ok: false
      error: string
    }

const REPO_SEGMENT_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/
const SAFE_BRANCH_RE = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,199}$/

export function isOrcaUpdateSource(value: unknown): value is OrcaUpdateSource {
  return value === 'official' || value === 'fork'
}

export function isForkUpdateChannel(value: unknown): value is ForkUpdateChannel {
  return value === 'releases' || value === 'branch'
}

export function validateForkRepoSlug(
  raw: string
): { valid: true; owner: string; repo: string; slug: string } | { valid: false; error: string } {
  const trimmed = raw
    .trim()
    .replace(/^https?:\/\/github\.com\//i, '')
    .replace(/\.git$/i, '')
  const parts = trimmed.split('/')
  if (parts.length !== 2) {
    return { valid: false, error: 'Repository must be in owner/repo format (e.g. Betelgeu/orca).' }
  }
  const [owner, repo] = parts
  if (
    !REPO_SEGMENT_RE.test(owner) ||
    !REPO_SEGMENT_RE.test(repo) ||
    owner.includes('..') ||
    repo.includes('..')
  ) {
    return { valid: false, error: 'Invalid GitHub owner/repo characters.' }
  }
  return { valid: true, owner, repo, slug: `${owner}/${repo}` }
}

export function validateForkBranchName(raw: string): boolean {
  const trimmed = raw.trim()
  if (!trimmed || trimmed.includes('..') || trimmed.endsWith('/') || trimmed.endsWith('.lock')) {
    return false
  }
  return SAFE_BRANCH_RE.test(trimmed)
}

export function resolveForkUpdateSettings(
  settings?: ForkUpdateGlobalSettings | null
): ResolvedForkUpdateSettings {
  const repoInput =
    typeof settings?.forkUpdateRepo === 'string' ? settings.forkUpdateRepo.trim() : ''
  const parsedRepo = validateForkRepoSlug(repoInput)
  const branchInput =
    typeof settings?.forkUpdateBranch === 'string' ? settings.forkUpdateBranch.trim() : ''

  return {
    updateSource: isOrcaUpdateSource(settings?.updateSource) ? settings.updateSource : 'official',
    forkUpdateRepo: parsedRepo.valid ? parsedRepo.slug : DEFAULT_FORK_UPDATE_REPO,
    forkUpdateChannel: isForkUpdateChannel(settings?.forkUpdateChannel)
      ? settings.forkUpdateChannel
      : 'releases',
    forkUpdateBranch: validateForkBranchName(branchInput)
      ? branchInput
      : DEFAULT_FORK_UPDATE_BRANCH,
    forkUpdateIncludePrereleases:
      typeof settings?.forkUpdateIncludePrereleases === 'boolean'
        ? settings.forkUpdateIncludePrereleases
        : true
  }
}

export {
  compareSemverTags,
  isBranchCommitAhead,
  selectPlatformReleaseAsset
} from './fork-update-matching'
