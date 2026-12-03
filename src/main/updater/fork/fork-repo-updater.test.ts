import { describe, expect, it, vi } from 'vitest'
import {
  compareSemverTags,
  isBranchCommitAhead,
  resolveForkUpdateSettings,
  selectPlatformReleaseAsset,
  validateForkBranchName,
  validateForkRepoSlug,
  type ForkUpdateAsset
} from '../../../shared/updater/fork-update-settings'
import { checkForkRepositoryUpdate, isTrustedForkAssetUrl } from './fork-repo-updater'

vi.mock('electron', () => ({
  app: { getPath: () => '/tmp', getVersion: () => '1.5.0' },
  shell: { openPath: vi.fn(), showItemInFolder: vi.fn() }
}))

describe('Fork repository updater domain & routing', () => {
  it('resolves defaults safely and validates owner/repo slugs', () => {
    expect(resolveForkUpdateSettings(undefined)).toEqual({
      updateSource: 'official',
      forkUpdateRepo: 'Betelgeu/orca',
      forkUpdateChannel: 'releases',
      forkUpdateBranch: 'Betelgeu/agy-powertools',
      forkUpdateIncludePrereleases: true
    })

    expect(validateForkRepoSlug('Betelgeu/orca')).toEqual({
      valid: true,
      owner: 'Betelgeu',
      repo: 'orca',
      slug: 'Betelgeu/orca'
    })
    expect(validateForkRepoSlug('https://github.com/Betelgeu/orca.git')).toEqual({
      valid: true,
      owner: 'Betelgeu',
      repo: 'orca',
      slug: 'Betelgeu/orca'
    })
    expect(validateForkRepoSlug('../bad/repo').valid).toBe(false)
    expect(validateForkRepoSlug('only-one-part').valid).toBe(false)
    expect(validateForkBranchName('Betelgeu/agy-powertools')).toBe(true)
    expect(validateForkBranchName('bad..branch')).toBe(false)
  })

  it('compares semver tags including prereleases and matches platform installer assets', () => {
    expect(compareSemverTags('1.4.200', 'v1.4.201')).toBeGreaterThan(0)
    expect(compareSemverTags('1.4.200', 'v1.4.200')).toBe(0)
    expect(compareSemverTags('1.4.200', 'v1.4.200-beta.1')).toBeLessThan(0)
    expect(compareSemverTags('1.4.200-beta.1', 'v1.4.200')).toBeGreaterThan(0)
    expect(compareSemverTags('1.4.200-beta.1', 'v1.4.200-beta.2')).toBeGreaterThan(0)

    const assets: ForkUpdateAsset[] = [
      {
        name: 'Orca-1.5.0-x64.dmg',
        downloadUrl: 'https://github.com/Betelgeu/orca/releases/download/v1.5.0/Orca-1.5.0-x64.dmg',
        sizeBytes: 120_000_000,
        contentType: 'application/x-apple-diskimage'
      },
      {
        name: 'Orca-1.5.0-arm64.dmg',
        downloadUrl:
          'https://github.com/Betelgeu/orca/releases/download/v1.5.0/Orca-1.5.0-arm64.dmg',
        sizeBytes: 118_000_000,
        contentType: 'application/x-apple-diskimage'
      },
      {
        name: 'Orca-1.5.0-arm64.dmg.blockmap',
        downloadUrl:
          'https://github.com/Betelgeu/orca/releases/download/v1.5.0/Orca-1.5.0-arm64.dmg.blockmap',
        sizeBytes: 120_000,
        contentType: 'application/octet-stream'
      },
      {
        name: 'Orca-Setup-1.5.0.exe',
        downloadUrl:
          'https://github.com/Betelgeu/orca/releases/download/v1.5.0/Orca-Setup-1.5.0.exe',
        sizeBytes: 110_000_000,
        contentType: 'application/octet-stream'
      }
    ]

    expect(selectPlatformReleaseAsset(assets, 'darwin', 'arm64')?.name).toBe('Orca-1.5.0-arm64.dmg')
    expect(selectPlatformReleaseAsset(assets, 'win32', 'x64')?.name).toBe('Orca-Setup-1.5.0.exe')
    expect(isBranchCommitAhead('a1a1d2330', 'b903d9f60deadbeef')).toBe(true)
    expect(isBranchCommitAhead('a1a1d2330', 'a1a1d23306aa7b0d')).toBe(false)
    expect(
      isTrustedForkAssetUrl('https://github.com/Betelgeu/orca/releases/download/v1/a.dmg')
    ).toBe(true)
    expect(isTrustedForkAssetUrl('https://evil.example/a.dmg')).toBe(false)
  })

  it('delegates cleanly to official updater when updateSource is official', async () => {
    const fetchFn = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({}) }))
    const result = await checkForkRepositoryUpdate(
      resolveForkUpdateSettings({ updateSource: 'official' }),
      { currentVersion: '1.4.200', fetchFn, token: null }
    )
    expect(result).toEqual({ ok: true, source: 'official', delegatedToOfficial: true })
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('checks fork GitHub Releases and branch commits end-to-end', async () => {
    const releaseFetch = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => [
        {
          tag_name: 'v1.5.0-fork.2',
          name: 'v1.5.0-fork.2 (AGY Powertools)',
          html_url: 'https://github.com/Betelgeu/orca/releases/tag/v1.5.0-fork.2',
          published_at: '2026-12-03T08:00:00Z',
          draft: false,
          prerelease: true,
          body: 'Added AGY Powertools & slash commands.',
          assets: [
            {
              name: 'Orca-1.5.0-fork.2-arm64.dmg',
              browser_download_url:
                'https://github.com/Betelgeu/orca/releases/download/v1.5.0-fork.2/Orca-1.5.0-fork.2-arm64.dmg',
              size: 125_000_000,
              content_type: 'application/x-apple-diskimage'
            }
          ]
        }
      ]
    }))

    const relResult = await checkForkRepositoryUpdate(
      resolveForkUpdateSettings({
        updateSource: 'fork',
        forkUpdateRepo: 'Betelgeu/orca',
        forkUpdateChannel: 'releases',
        forkUpdateIncludePrereleases: true
      }),
      {
        currentVersion: '1.4.268',
        platform: 'darwin',
        arch: 'arm64',
        fetchFn: releaseFetch,
        token: null
      }
    )

    expect(relResult.ok).toBe(true)
    if (relResult.ok && relResult.source === 'fork' && relResult.channel === 'releases') {
      expect(relResult.updateAvailable).toBe(true)
      expect(relResult.tagName).toBe('v1.5.0-fork.2')
      expect(relResult.matchedAsset?.name).toBe('Orca-1.5.0-fork.2-arm64.dmg')
    }

    const branchFetch = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        sha: 'abcdef1234567890abcdef1234567890abcdef12',
        html_url:
          'https://github.com/Betelgeu/orca/commit/abcdef1234567890abcdef1234567890abcdef12',
        commit: {
          message: 'feat(agy): redesign powertools UI\n\ndetails',
          author: { name: 'Betelgeu', date: '2026-12-03T09:15:00Z' }
        }
      })
    }))

    const branchResult = await checkForkRepositoryUpdate(
      resolveForkUpdateSettings({
        updateSource: 'fork',
        forkUpdateRepo: 'Betelgeu/orca',
        forkUpdateChannel: 'branch',
        forkUpdateBranch: 'Betelgeu/agy-powertools'
      }),
      {
        currentVersion: '1.4.268',
        currentCommit: 'a1a1d2330',
        fetchFn: branchFetch,
        token: null
      }
    )

    expect(branchResult.ok).toBe(true)
    if (branchResult.ok && branchResult.source === 'fork' && branchResult.channel === 'branch') {
      expect(branchResult.updateAvailable).toBe(true)
      expect(branchResult.shortSha).toBe('abcdef12')
      expect(branchResult.commitMessage).toBe('feat(agy): redesign powertools UI')
      expect(branchResult.compareUrl).toBe(
        'https://github.com/Betelgeu/orca/compare/a1a1d233...abcdef12'
      )
    }
  })
})
