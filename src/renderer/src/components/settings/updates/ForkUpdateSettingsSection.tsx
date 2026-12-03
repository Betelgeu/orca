import type React from 'react'
import { useEffect, useState } from 'react'
import { GitFork, Loader2, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store/index'
import {
  DEFAULT_FORK_UPDATE_BRANCH,
  DEFAULT_FORK_UPDATE_REPO,
  isForkUpdateChannel,
  isOrcaUpdateSource,
  resolveForkUpdateSettings,
  validateForkBranchName,
  validateForkRepoSlug,
  type ForkUpdateAsset,
  type ForkUpdateCheckResult,
  type ForkUpdateDownloadResult,
  type ForkUpdateGlobalSettings
} from '../../../../../shared/updater/fork-update-settings'
import { SettingsRow } from '../form-controls/SettingsFormControls'
import { SearchableSetting } from '../section-layout/SearchableSetting'
import { SettingsGroupNestedRows } from '../section-layout/SettingsGroup'
import { ForkUpdateResultCard } from './ForkUpdateResultCard'

async function invokeForkCheck(
  payload: ForkUpdateGlobalSettings,
  fallbackRepo: string
): Promise<ForkUpdateCheckResult> {
  try {
    return await window.api.updater.checkForkUpdate(payload)
  } catch (error) {
    return {
      ok: false,
      source: 'fork',
      repo: fallbackRepo,
      error: error instanceof Error ? error.message : String(error)
    }
  }
}

async function invokeForkDownload(
  asset: ForkUpdateAsset,
  repo: string
): Promise<ForkUpdateDownloadResult> {
  try {
    return await window.api.updater.downloadForkAsset(asset, repo)
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) }
  }
}

export function ForkUpdateSettingsSection({
  initialCheckResult
}: {
  initialCheckResult?: ForkUpdateCheckResult | null
} = {}): React.JSX.Element {
  const t = useTranslate()
  const settings = useAppStore((s) => s.settings)
  const updateSettings = useAppStore((s) => s.updateSettings)
  const resolved = resolveForkUpdateSettings(settings)

  const [repoDraft, setRepoDraft] = useState(resolved.forkUpdateRepo)
  const [branchDraft, setBranchDraft] = useState(resolved.forkUpdateBranch)
  const [checking, setChecking] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [checkResult, setCheckResult] = useState<ForkUpdateCheckResult | null>(
    initialCheckResult ?? null
  )

  useEffect(() => {
    setRepoDraft(resolved.forkUpdateRepo)
  }, [resolved.forkUpdateRepo])

  useEffect(() => {
    setBranchDraft(resolved.forkUpdateBranch)
  }, [resolved.forkUpdateBranch])

  const repoValidation = validateForkRepoSlug(repoDraft)
  const branchValid = validateForkBranchName(branchDraft)
  const isForkSource = resolved.updateSource === 'fork'

  const commitRepoDraft = (): void => {
    const trimmed = repoDraft.trim()
    if (!trimmed) {
      setRepoDraft(DEFAULT_FORK_UPDATE_REPO)
      void updateSettings({ forkUpdateRepo: DEFAULT_FORK_UPDATE_REPO })
      return
    }
    const parsed = validateForkRepoSlug(trimmed)
    if (parsed.valid) {
      setRepoDraft(parsed.slug)
      void updateSettings({ forkUpdateRepo: parsed.slug })
    }
  }

  const commitBranchDraft = (): void => {
    const trimmed = branchDraft.trim()
    if (!trimmed) {
      setBranchDraft(DEFAULT_FORK_UPDATE_BRANCH)
      void updateSettings({ forkUpdateBranch: DEFAULT_FORK_UPDATE_BRANCH })
      return
    }
    if (validateForkBranchName(trimmed)) {
      setBranchDraft(trimmed)
      void updateSettings({ forkUpdateBranch: trimmed })
    }
  }

  const handleCheck = async (): Promise<void> => {
    if (isForkSource && !repoValidation.valid) {
      return
    }
    if (isForkSource && resolved.forkUpdateChannel === 'branch' && !branchValid) {
      return
    }
    setChecking(true)
    const payload: ForkUpdateGlobalSettings = {
      updateSource: resolved.updateSource,
      forkUpdateRepo: repoValidation.valid ? repoValidation.slug : resolved.forkUpdateRepo,
      forkUpdateChannel: resolved.forkUpdateChannel,
      forkUpdateBranch: branchValid ? branchDraft.trim() : resolved.forkUpdateBranch,
      forkUpdateIncludePrereleases: resolved.forkUpdateIncludePrereleases
    }
    const result = await invokeForkCheck(payload, resolved.forkUpdateRepo)
    setCheckResult(result)
    if (!result.ok) {
      toast.error(t('settings.forkUpdate.checkFailed', 'Fork update check failed'), {
        description: result.error
      })
    }
    setChecking(false)
  }

  const handleDownloadAsset = async (): Promise<void> => {
    if (
      !checkResult ||
      !checkResult.ok ||
      checkResult.source !== 'fork' ||
      checkResult.channel !== 'releases' ||
      !checkResult.matchedAsset
    ) {
      return
    }
    setDownloading(true)
    const res = await invokeForkDownload(checkResult.matchedAsset, checkResult.repo)
    if (res.ok) {
      toast.success(
        t('settings.forkUpdate.downloadReady', 'Downloaded {{file}}', { file: res.fileName })
      )
    } else {
      toast.error(t('settings.forkUpdate.downloadFailed', 'Download failed'), {
        description: res.error
      })
    }
    setDownloading(false)
  }

  const openExternal = (url: string): void => {
    if (window.api?.shell?.openUrl) {
      void window.api.shell.openUrl(url)
    } else {
      window.open(url, '_blank', 'noopener,noreferrer')
    }
  }

  return (
    <SearchableSetting
      title={t('settings.forkUpdate.title', 'Update from Fork Repository')}
      description={t(
        'settings.forkUpdate.description',
        'Check and install Orca updates from your custom GitHub fork releases or branch.'
      )}
      keywords={['fork', 'update', 'github', 'repo', 'branch', 'release', 'custom']}
    >
      <div data-testid="fork-update-settings-section">
        <SettingsRow
          label={t('settings.forkUpdate.sourceLabel', 'Update source')}
          description={t(
            'settings.forkUpdate.sourceDesc',
            'Choose between official Orca releases and your own GitHub fork repository.'
          )}
          control={
            <Select
              value={resolved.updateSource}
              onValueChange={(value) => {
                if (isOrcaUpdateSource(value)) {
                  void updateSettings({ updateSource: value })
                  setCheckResult(null)
                }
              }}
            >
              <SelectTrigger
                size="sm"
                className="w-56"
                aria-label={t('settings.forkUpdate.sourceLabel', 'Update source')}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="official">
                  {t('settings.forkUpdate.sourceOfficial', 'Official Orca Releases')}
                </SelectItem>
                <SelectItem value="fork">
                  {t('settings.forkUpdate.sourceFork', 'Fork Repository (GitHub)')}
                </SelectItem>
              </SelectContent>
            </Select>
          }
        />

        {isForkSource ? (
          <SettingsGroupNestedRows>
            <SettingsRow
              label={t('settings.forkUpdate.repoLabel', 'Fork repository')}
              description={
                repoValidation.valid
                  ? t('settings.forkUpdate.repoDesc', 'GitHub repository in owner/repo format.')
                  : repoValidation.error
              }
              control={
                <Input
                  value={repoDraft}
                  onChange={(event) => setRepoDraft(event.target.value)}
                  onBlur={commitRepoDraft}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      commitRepoDraft()
                    }
                  }}
                  placeholder={DEFAULT_FORK_UPDATE_REPO}
                  aria-invalid={!repoValidation.valid}
                  aria-label={t('settings.forkUpdate.repoLabel', 'Fork repository')}
                  variant="code"
                  className="h-7 w-56"
                />
              }
            />

            <SettingsRow
              label={t('settings.forkUpdate.channelLabel', 'Fork update channel')}
              description={t(
                'settings.forkUpdate.channelDesc',
                'Check GitHub Releases with installers or track commits on a target branch.'
              )}
              control={
                <Select
                  value={resolved.forkUpdateChannel}
                  onValueChange={(value) => {
                    if (isForkUpdateChannel(value)) {
                      void updateSettings({ forkUpdateChannel: value })
                      setCheckResult(null)
                    }
                  }}
                >
                  <SelectTrigger
                    size="sm"
                    className="w-56"
                    aria-label={t('settings.forkUpdate.channelLabel', 'Fork update channel')}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="releases">
                      {t('settings.forkUpdate.channelReleases', 'GitHub Releases')}
                    </SelectItem>
                    <SelectItem value="branch">
                      {t('settings.forkUpdate.channelBranch', 'Branch Commits')}
                    </SelectItem>
                  </SelectContent>
                </Select>
              }
            />

            {resolved.forkUpdateChannel === 'releases' ? (
              <SettingsRow
                label={t('settings.forkUpdate.prereleaseLabel', 'Include prereleases')}
                description={t(
                  'settings.forkUpdate.prereleaseDesc',
                  'Offer prerelease tags published on your fork repository.'
                )}
                control={
                  <Switch
                    checked={resolved.forkUpdateIncludePrereleases}
                    onCheckedChange={(checked) =>
                      void updateSettings({ forkUpdateIncludePrereleases: checked })
                    }
                    aria-label={t('settings.forkUpdate.prereleaseLabel', 'Include prereleases')}
                  />
                }
              />
            ) : (
              <SettingsRow
                label={t('settings.forkUpdate.branchLabel', 'Target branch')}
                description={
                  branchValid
                    ? t(
                        'settings.forkUpdate.branchDesc',
                        'Branch on the fork repo to compare against your current build.'
                      )
                    : t('settings.forkUpdate.branchInvalid', 'Enter a valid git branch name.')
                }
                control={
                  <Input
                    value={branchDraft}
                    onChange={(event) => setBranchDraft(event.target.value)}
                    onBlur={commitBranchDraft}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        commitBranchDraft()
                      }
                    }}
                    placeholder={DEFAULT_FORK_UPDATE_BRANCH}
                    aria-invalid={!branchValid}
                    aria-label={t('settings.forkUpdate.branchLabel', 'Target branch')}
                    variant="code"
                    className="h-7 w-56"
                  />
                }
              />
            )}

            <div className="py-3">
              <div className="agy-surface-card rounded-xl border border-border bg-card/75 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="agy-info-pill inline-flex size-7 shrink-0 items-center justify-center rounded-lg">
                      <GitFork className="size-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-mono text-xs font-semibold text-foreground">
                        {repoValidation.valid ? repoValidation.slug : resolved.forkUpdateRepo}
                      </p>
                      <p className="text-2xs text-muted-foreground">
                        {resolved.forkUpdateChannel === 'releases'
                          ? t('settings.forkUpdate.modeReleasesSummary', 'Channel: GitHub Releases')
                          : t('settings.forkUpdate.modeBranchSummary', 'Branch: {{branch}}', {
                              branch: branchValid ? branchDraft.trim() : resolved.forkUpdateBranch
                            })}
                      </p>
                    </div>
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={
                      checking ||
                      !repoValidation.valid ||
                      (resolved.forkUpdateChannel === 'branch' && !branchValid)
                    }
                    onClick={() => void handleCheck()}
                  >
                    {checking ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="size-3.5" />
                    )}
                    {t('settings.forkUpdate.checkNow', 'Check fork updates')}
                  </Button>
                </div>

                {checkResult && checkResult.source === 'fork' ? (
                  <div className="mt-3 border-t border-border/80 pt-3 text-xs">
                    <ForkUpdateResultCard
                      result={checkResult}
                      downloading={downloading}
                      onDownloadAsset={() => void handleDownloadAsset()}
                      onOpenExternal={openExternal}
                    />
                  </div>
                ) : null}
              </div>
            </div>
          </SettingsGroupNestedRows>
        ) : null}
      </div>
    </SearchableSetting>
  )
}
