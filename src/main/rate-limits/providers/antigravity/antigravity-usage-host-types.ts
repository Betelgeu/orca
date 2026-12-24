export type AntigravityVersionProbeResult = {
  code: number | null
  signal?: NodeJS.Signals | null
  stdout: string
  stderr: string
  timedOut: boolean
  proxyError?: string
  sawModelTurn?: boolean
}

export type AntigravityVersionCheck =
  | { supported: true; version: string }
  | { supported: false; version: string | null }

export type HostAntigravityRunOptions = { env?: NodeJS.ProcessEnv; cwd?: string }

export type HostAntigravityRunner = {
  program?: string
  homePath: string
  env: NodeJS.ProcessEnv
  platform: NodeJS.Platform
  run: (
    args: readonly string[],
    timeoutMs: number,
    options?: HostAntigravityRunOptions
  ) => Promise<AntigravityVersionProbeResult>
  verifyVersion: () => Promise<AntigravityVersionCheck>
}
