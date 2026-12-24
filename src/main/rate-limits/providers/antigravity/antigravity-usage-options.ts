import type { runProcess } from '@orca/process-host'
import type { LocalAccountRuntimeTarget } from '../../../../shared/agent-accounts/local-account-runtime'
import type { NetworkProxySettings } from '../../../../shared/network/network-proxy'
import type { resolveCommandOnLocalPath } from '../../../ipc/command-path/command-path-resolver'
import type { isWslDistroRunningForBackgroundWork } from '../../../wsl/discovery/wsl-background-distro-gate'
import type { fetchAntigravityCloudCodeQuota } from './antigravity-cloudcode-quota'
import type {
  AntigravityCredentialPresenceCheck,
  BeforeAntigravityUsageResult,
  WslAntigravityRunner
} from './antigravity-usage-credential-gate'

export type AntigravityUsageDependencies = {
  /** Injected so tests exercise the classification without spawning agy. */
  runCommand?: typeof runProcess
  resolveCommand?: typeof resolveCommandOnLocalPath
  resolveEnvironment?: () => Promise<NodeJS.ProcessEnv>
  checkCredentialPresence?: AntigravityCredentialPresenceCheck
  runWslCommand?: WslAntigravityRunner
  isWslDistroRunning?: typeof isWslDistroRunningForBackgroundWork
  fetchCloudCodeQuota?: typeof fetchAntigravityCloudCodeQuota
  platform?: NodeJS.Platform
  now?: () => number
}

export type FetchAntigravityRateLimitsOptions = AntigravityUsageDependencies & {
  beforeUsage?: (target: LocalAccountRuntimeTarget) => Promise<BeforeAntigravityUsageResult>
  signal?: AbortSignal
  /** A WSL target reads the agy installed and signed in inside that distro. */
  target?: LocalAccountRuntimeTarget
  networkProxySettings?: NetworkProxySettings
  /** Explicit user refresh: revalidate any cached WSL guest proxy snapshot before probing. */
  refreshProxy?: boolean
}
