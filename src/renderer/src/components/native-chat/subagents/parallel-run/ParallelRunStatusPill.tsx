import { AlertCircle, Check, HelpCircle } from 'lucide-react'
import { cn } from '@/lib/class-names'

export type ParallelRunPillTone = 'working' | 'done' | 'failed' | 'needs-you' | 'stopped'

/** Status badge shared by Phase 1 subagent parallel cards and Phase 2 worker dock headers.
 *  Uses a static `.bg-agent-working` dot while working to honor Orca's compositor/test invariants. */
export function ParallelRunStatusPill({
  tone,
  label,
  className
}: {
  tone: ParallelRunPillTone
  label: string
  className?: string
}): React.JSX.Element {
  return (
    <span
      data-parallel-run-pill={tone}
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium tabular-nums',
        tone === 'working' && 'border-border bg-muted/70 text-agent-working-text',
        tone === 'done' &&
          'border-status-success-border bg-status-success-background text-status-success',
        tone === 'failed' && 'border-destructive/30 bg-destructive/10 text-destructive',
        tone === 'needs-you' &&
          'border-status-warning-border bg-status-warning-background text-status-warning-text',
        tone === 'stopped' && 'border-border bg-muted text-muted-foreground',
        className
      )}
    >
      {tone === 'working' ? (
        <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-agent-working" />
      ) : null}
      {tone === 'done' ? <Check aria-hidden className="size-3 shrink-0" /> : null}
      {tone === 'failed' ? <AlertCircle aria-hidden className="size-3 shrink-0" /> : null}
      {tone === 'needs-you' ? <HelpCircle aria-hidden className="size-3 shrink-0" /> : null}
      {tone === 'stopped' ? (
        <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-muted-foreground/60" />
      ) : null}
      <span>{label}</span>
    </span>
  )
}
