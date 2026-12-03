import { runProcess } from '@orca/process-host'
import {
  getProxyBypassRulesFromEnvironment,
  PROXY_ENV_KEYS
} from '../../../../shared/network/network-proxy'

const PROXY_URL_KEYS = new Set(PROXY_ENV_KEYS.map((key) => key.toLowerCase()))

export type MacosGoProxyEnv = {
  httpProxy: string | null
  httpsProxy: string | null
  noProxy: readonly string[]
}

let inFlightRead: Promise<MacosGoProxyEnv | null> | null = null

function hasProxyEnv(env: NodeJS.ProcessEnv): boolean {
  return Object.entries(env).some(
    ([key, value]) => PROXY_URL_KEYS.has(key.toLowerCase()) && Boolean(value?.trim())
  )
}

function normalizeBypassEntryForGo(raw: string): string | null {
  const entry = raw.trim()
  if (!entry) {
    return null
  }
  const lower = entry.toLowerCase()
  if (lower === 'localhost' || lower === '127.0.0.1' || lower === '::1') {
    return lower
  }
  // Go net/http NO_PROXY accepts CIDR prefixes (127.0.0.0/8), exact hosts, and leading-dot suffixes.
  const ipv4Wildcard = /^(\d{1,3}(?:\.\d{1,3}){0,2})\.\*$/.exec(entry)
  if (ipv4Wildcard) {
    const octets = ipv4Wildcard[1].split('.').map(Number)
    if (octets.every((n) => Number.isInteger(n) && n >= 0 && n <= 255)) {
      const prefix = octets.length * 8
      while (octets.length < 4) {
        octets.push(0)
      }
      return `${octets.join('.')}/${prefix}`
    }
    return null
  }
  if (entry.startsWith('*.')) {
    return entry.slice(1)
  }
  if (entry.startsWith('*')) {
    const stripped = entry.slice(1).replace(/^\./, '')
    return stripped ? `.${stripped}` : null
  }
  if (/[\s*]/.test(entry)) {
    return null
  }
  return entry
}

/** Parse `scutil --proxy` output into proxy URLs compatible with Go's net/http transport. */
export function parseMacosGoProxyOutput(output: string): MacosGoProxyEnv | null {
  const fields = new Map<string, string>()
  const exceptions: string[] = []
  let depth = 0
  let inExceptions = false
  let opened = false

  for (const line of output.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed) {
      continue
    }
    if (!opened) {
      if (trimmed !== '<dictionary> {') {
        return null
      }
      opened = true
      depth = 1
      continue
    }
    if (trimmed === '}') {
      if (--depth < 0) {
        return null
      }
      if (depth === 1) {
        inExceptions = false
      }
      continue
    }
    if (depth === 0) {
      return null
    }
    const match = /^\s+([^ ]+) : (.*)$/.exec(line)
    if (!match) {
      return null
    }
    const [, key, value] = match
    if (depth === 1) {
      fields.set(key, value)
      inExceptions = key === 'ExceptionsList' && value === '<array> {'
    } else if (depth === 2 && inExceptions) {
      exceptions.push(value)
    }
    if (value === '<dictionary> {' || value === '<array> {') {
      depth += 1
    }
  }

  if (!opened || depth !== 0) {
    return null
  }

  const readEndpoint = (prefix: 'HTTP' | 'HTTPS' | 'SOCKS', scheme: string): string | null => {
    if (Number(fields.get(`${prefix}Enable`) ?? 0) !== 1) {
      return null
    }
    const host = fields.get(`${prefix}Proxy`)?.trim()
    const port = fields.get(`${prefix}Port`)?.trim()
    if (!host) {
      return null
    }
    if (port !== undefined && !/^\d+$/.test(port)) {
      return null
    }
    const hostPart = host.includes(':') && !host.startsWith('[') ? `[${host}]` : host
    return `${scheme}://${hostPart}${port ? `:${port}` : ''}`
  }

  const httpEndpoint = readEndpoint('HTTP', 'http')
  const httpsEndpoint = readEndpoint('HTTPS', 'http')
  const socksEndpoint = readEndpoint('SOCKS', 'socks5')
  const httpProxy = httpEndpoint ?? httpsEndpoint ?? socksEndpoint
  const httpsProxy = httpsEndpoint ?? httpEndpoint ?? socksEndpoint

  if (!httpProxy && !httpsProxy) {
    return null
  }

  const noProxy = [
    ...new Set(
      exceptions.map(normalizeBypassEntryForGo).filter((item): item is string => Boolean(item))
    )
  ]

  return { httpProxy, httpsProxy, noProxy }
}

/** Read macOS system proxy via `scutil --proxy` so GUI-launched Go CLIs inherit OS proxy rules. */
export function readMacosGoProxyEnv(): Promise<MacosGoProxyEnv | null> {
  if (process.platform !== 'darwin') {
    return Promise.resolve(null)
  }
  return (inFlightRead ??= (async () => {
    try {
      const result = await runProcess({
        program: '/usr/sbin/scutil',
        args: ['--proxy'],
        timeoutMs: 3000,
        maxOutputBytes: 64 * 1024
      })
      if (result.code !== 0 || result.signal || result.timedOut || result.outputTruncated) {
        return null
      }
      return parseMacosGoProxyOutput(result.stdout)
    } catch {
      return null
    }
  })().finally(() => {
    inFlightRead = null
  }))
}

export async function withMacosSystemProxyEnv(
  env: NodeJS.ProcessEnv,
  options: {
    platform: NodeJS.Platform
    resolveMacosSystemProxy?: () => Promise<MacosGoProxyEnv | null>
  }
): Promise<NodeJS.ProcessEnv> {
  if (options.platform !== 'darwin' || hasProxyEnv(env)) {
    return env
  }
  const systemProxy = await (options.resolveMacosSystemProxy ?? readMacosGoProxyEnv)()
  if (!systemProxy || (!systemProxy.httpProxy && !systemProxy.httpsProxy)) {
    return env
  }
  const existingBypass = getProxyBypassRulesFromEnvironment(env).split(';').filter(Boolean)
  const mergedNoProxy = [...new Set([...existingBypass, ...systemProxy.noProxy])].join(',')
  return {
    ...env,
    ...(systemProxy.httpProxy
      ? { HTTP_PROXY: systemProxy.httpProxy, http_proxy: systemProxy.httpProxy }
      : {}),
    ...(systemProxy.httpsProxy
      ? { HTTPS_PROXY: systemProxy.httpsProxy, https_proxy: systemProxy.httpsProxy }
      : {}),
    ...(mergedNoProxy ? { NO_PROXY: mergedNoProxy, no_proxy: mergedNoProxy } : {})
  }
}
