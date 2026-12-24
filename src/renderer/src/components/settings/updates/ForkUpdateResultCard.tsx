import type React from 'react'
import { CheckCircle2, Download, ExternalLink, GitBranch, Loader2, Tag } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import type { ForkUpdateCheckResult } from '../../../../../shared/updater/fork-update-settings'

function formatShortDate(iso: string | null, locale: string): string | null {
  if (!iso) {
    return null
  }
  const ts = Date.parse(iso)
  if (!Number.isFinite(ts)) {
    return null
  }
  return new Date(ts).toLocaleDateString(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  })
}

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }
  if (bytes >= 1024) {
    return `${(bytes / 1024).toFixed(0)} KB`
  }
  return `${bytes} B`
}

export function ForkUpdateResultCard({
  result,
  downloading,
  onDownloadAsset,
  onOpenExternal
}: {
  result: Extract<ForkUpdateCheckResult, { source: 'fork' }>
  downloading: boolean
  onDownloadAsset: () => void
  onOpenExternal: (url: string) => void
}): React.JSX.Element {
  const t = useTranslate()
  const locale = useIntlLocale()

  if (!result.ok) {
    return <p className="agy-tone-critical text-2xs">{result.error}</p>
  }

  if (result.channel === 'releases') {
    return (
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Tag className="agy-ctx-messages-text size-3.5" />
            <span className="font-semibold text-foreground">{result.releaseName}</span>
            <span
              className={cn(
                'rounded-full px-2 py-0.5 text-3xs font-semibold leading-none',
                result.updateAvailable ? 'agy-pill-ok' : 'agy-info-pill'
              )}
            >
              {result.updateAvailable
                ? t('settings.forkUpdate.updateAvailable', 'Update available')
                : t('settings.forkUpdate.upToDate', 'Up to date')}
            </span>
            {result.isPrerelease ? (
              <span className="agy-pill-warn rounded-full px-1.5 py-0.5 text-3xs font-medium leading-none">
                {t('settings.forkUpdate.prereleaseTag', 'Prerelease')}
              </span>
            ) : null}
          </div>
          <span className="font-mono text-2xs tabular-nums text-muted-foreground">
            v{result.currentVersion} → {result.tagName}
          </span>
        </div>

        {result.notes ? (
          <p className="line-clamp-2 text-2xs text-muted-foreground">{result.notes}</p>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-3xs text-muted-foreground">
            {result.publishedAt
              ? t('settings.forkUpdate.publishedOn', 'Published {{date}}', {
                  date: formatShortDate(result.publishedAt, locale) ?? ''
                })
              : null}
            {result.matchedAsset
              ? ` · ${result.matchedAsset.name} (${formatBytes(result.matchedAsset.sizeBytes)})`
              : ''}
          </span>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => onOpenExternal(result.releaseUrl)}
            >
              <ExternalLink className="size-3.5" />
              {t('settings.forkUpdate.viewRelease', 'View Release')}
            </Button>
            {result.matchedAsset ? (
              <Button type="button" size="sm" disabled={downloading} onClick={onDownloadAsset}>
                {downloading ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Download className="size-3.5" />
                )}
                {t('settings.forkUpdate.downloadAndInstall', 'Download & Install')}
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <GitBranch className="agy-ctx-messages-text size-3.5" />
          <span className="font-mono text-xs font-semibold text-foreground">{result.branch}</span>
          <span
            className={cn(
              'rounded-full px-2 py-0.5 text-3xs font-semibold leading-none',
              result.updateAvailable ? 'agy-pill-ok' : 'agy-info-pill'
            )}
          >
            {result.updateAvailable
              ? t('settings.forkUpdate.newCommitsAvailable', 'New commits')
              : t('settings.forkUpdate.branchUpToDate', 'Up to date')}
          </span>
        </div>
        <span className="font-mono text-2xs tabular-nums text-muted-foreground">
          {result.currentCommit
            ? `${result.currentCommit.slice(0, 8)} → ${result.shortSha}`
            : result.shortSha}
        </span>
      </div>

      <p className="truncate text-2xs text-foreground">{result.commitMessage}</p>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-3xs text-muted-foreground">
          <CheckCircle2 className="agy-tone-ok size-3" />
          {result.authorName ? `${result.authorName} · ` : ''}
          {formatShortDate(result.commitDate, locale) ?? result.shortSha}
        </span>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => onOpenExternal(result.commitUrl)}
          >
            <ExternalLink className="size-3.5" />
            {t('settings.forkUpdate.viewCommit', 'View Commit')}
          </Button>
          {result.compareUrl ? (
            <Button type="button" size="sm" onClick={() => onOpenExternal(result.compareUrl!)}>
              <GitBranch className="size-3.5" />
              {t('settings.forkUpdate.compareChanges', 'Compare Changes')}
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  )
}
