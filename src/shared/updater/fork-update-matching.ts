import type { ForkUpdateAsset } from './fork-update-settings'

type ParsedSemver = {
  major: number
  minor: number
  patch: number
  prerelease: string[]
}

function parseSemver(raw: string): ParsedSemver | null {
  const cleaned = raw.trim().replace(/^v/i, '').split('+')[0]
  const [core, pre] = cleaned.split('-', 2)
  const nums = core.split('.').map((part) => Number.parseInt(part, 10))
  if (nums.length < 2 || nums.some((n) => !Number.isFinite(n) || n < 0)) {
    return null
  }
  return {
    major: nums[0] ?? 0,
    minor: nums[1] ?? 0,
    patch: nums[2] ?? 0,
    prerelease: pre ? pre.split('.').filter(Boolean) : []
  }
}

/** Returns >0 when `remoteTag` is newer than `currentVersion`, 0 when equal, <0 when older. */
export function compareSemverTags(currentVersion: string, remoteTag: string): number {
  const curr = parseSemver(currentVersion)
  const next = parseSemver(remoteTag)
  if (!curr || !next) {
    return remoteTag.trim().replace(/^v/i, '') === currentVersion.trim().replace(/^v/i, '') ? 0 : 1
  }
  if (next.major !== curr.major) {
    return next.major - curr.major
  }
  if (next.minor !== curr.minor) {
    return next.minor - curr.minor
  }
  if (next.patch !== curr.patch) {
    return next.patch - curr.patch
  }
  if (curr.prerelease.length === 0 && next.prerelease.length === 0) {
    return 0
  }
  if (curr.prerelease.length > 0 && next.prerelease.length === 0) {
    return 1
  }
  if (curr.prerelease.length === 0 && next.prerelease.length > 0) {
    return -1
  }
  const len = Math.max(curr.prerelease.length, next.prerelease.length)
  for (let i = 0; i < len; i += 1) {
    const a = curr.prerelease[i]
    const b = next.prerelease[i]
    if (a === undefined) {
      return 1
    }
    if (b === undefined) {
      return -1
    }
    const aNum = /^\d+$/.test(a) ? Number(a) : null
    const bNum = /^\d+$/.test(b) ? Number(b) : null
    if (aNum !== null && bNum !== null && aNum !== bNum) {
      return bNum - aNum
    }
    if (a !== b) {
      return b.localeCompare(a)
    }
  }
  return 0
}

export function selectPlatformReleaseAsset(
  assets: readonly ForkUpdateAsset[],
  platform: NodeJS.Platform,
  arch: string
): ForkUpdateAsset | null {
  if (assets.length === 0) {
    return null
  }
  const normalizedArch = arch.toLowerCase()
  const isArm = normalizedArch === 'arm64' || normalizedArch === 'aarch64'
  const scoreAsset = (asset: ForkUpdateAsset): number => {
    const lower = asset.name.toLowerCase()
    if (lower.endsWith('.blockmap') || lower.endsWith('.sha256') || lower.endsWith('.sig')) {
      return -100
    }
    let score = 0
    if (platform === 'darwin') {
      if (lower.endsWith('.dmg')) {
        score += 50
      } else if (lower.endsWith('.zip') && (lower.includes('mac') || lower.includes('darwin'))) {
        score += 40
      } else {
        return -50
      }
      if (lower.includes('universal')) {
        score += 15
      } else if (isArm && (lower.includes('arm64') || lower.includes('aarch64'))) {
        score += 20
      } else if (
        !isArm &&
        (lower.includes('x64') || lower.includes('amd64') || lower.includes('intel'))
      ) {
        score += 20
      } else if (isArm && (lower.includes('x64') || lower.includes('amd64'))) {
        score -= 10
      }
    } else if (platform === 'win32') {
      if (lower.endsWith('.exe')) {
        score += 50
      } else if (lower.endsWith('.msi')) {
        score += 45
      } else {
        return -50
      }
      if (isArm && lower.includes('arm64')) {
        score += 20
      } else if (!isArm && (lower.includes('x64') || !lower.includes('arm64'))) {
        score += 15
      }
    } else {
      if (lower.endsWith('.appimage')) {
        score += 50
      } else if (lower.endsWith('.deb')) {
        score += 45
      } else if (lower.endsWith('.rpm')) {
        score += 40
      } else {
        return -50
      }
      if (isArm && (lower.includes('arm64') || lower.includes('aarch64'))) {
        score += 20
      } else if (
        !isArm &&
        (lower.includes('x86_64') || lower.includes('amd64') || lower.includes('x64'))
      ) {
        score += 20
      }
    }
    return score
  }

  let best: ForkUpdateAsset | null = null
  let bestScore = 0
  for (const asset of assets) {
    const score = scoreAsset(asset)
    if (score > bestScore) {
      best = asset
      bestScore = score
    }
  }
  return best
}

export function isBranchCommitAhead(
  currentCommit: string | null | undefined,
  remoteCommit: string
): boolean {
  const remote = remoteCommit.trim().toLowerCase()
  if (!remote) {
    return false
  }
  const current = currentCommit?.trim().toLowerCase() ?? ''
  if (!current) {
    return true
  }
  return !(remote.startsWith(current) || current.startsWith(remote))
}
