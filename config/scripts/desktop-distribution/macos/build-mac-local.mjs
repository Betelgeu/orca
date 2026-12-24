import { execFileSync } from 'node:child_process'
import { existsSync, lstatSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

export function createLocalBuildVersion(baseVersion, timestamp, commit) {
  if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(baseVersion)) {
    throw new Error(`Package version is not valid semver: ${baseVersion}`)
  }
  if (!Number.isSafeInteger(timestamp) || timestamp <= 0) {
    throw new Error('Local build timestamp is invalid.')
  }
  const sanitizedCommit = commit.replace(/[^0-9A-Za-z-]/g, '').slice(0, 12)
  if (!sanitizedCommit) {
    throw new Error('Git commit identity is empty.')
  }
  const suffix = `local.${timestamp}.${sanitizedCommit}`
  return baseVersion.includes('-') ? `${baseVersion}.${suffix}` : `${baseVersion}-${suffix}`
}

export function getLocalBuildIdentity() {
  const packageJson = JSON.parse(readFileSync(resolve('package.json'), 'utf8'))
  const commit = execFileSync('git', ['rev-parse', '--short=12', 'HEAD'], {
    encoding: 'utf8'
  }).trim()
  return {
    commit,
    version: createLocalBuildVersion(packageJson.version, Date.now(), commit)
  }
}

export function buildMacLocalElectronBuilderArgs({
  env = process.env,
  hostArch = process.arch,
  extraArgs = []
} = {}) {
  const args = [
    'exec',
    'electron-builder',
    '--config',
    'config/electron-builder.config.cjs',
    '--mac'
  ]
  const hasExplicitArch = extraArgs.some(
    (arg) => arg === '--x64' || arg === '--arm64' || arg === '--universal'
  )
  const configuredBunAot = env.ORCA_BUNDLED_BUN_AOT_RUNTIME?.trim()
  // Restrict to host arch unless the configured path explicitly provides both macOS slices.
  // Explicit target names (`dmg zip`) prevent electron-builder from expanding `mac.target` back to both arches.
  if (!hasExplicitArch && configuredBunAot && !configuredBunAot.includes('${arch}')) {
    const resolved = resolve(configuredBunAot)
    const hasBothMacSlices =
      existsSync(resolved) &&
      lstatSync(resolved).isDirectory() &&
      existsSync(join(resolved, 'orca-runtime-darwin-x64')) &&
      existsSync(join(resolved, 'orca-runtime-darwin-arm64'))
    if (!hasBothMacSlices && (hostArch === 'x64' || hostArch === 'arm64')) {
      args.push('dmg', 'zip', `--${hostArch}`)
    }
  }
  args.push(...extraArgs)
  return args
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  const extraArgs = process.argv.slice(2)
  const macTargetArgs =
    extraArgs.length === 0 && (process.arch === 'arm64' || process.arch === 'x64')
      ? [`dmg:${process.arch}`, `zip:${process.arch}`]
      : extraArgs
  const identity = getLocalBuildIdentity()
  const releaseVersion = process.env.ORCA_FORK_RELEASE_VERSION
  if (releaseVersion) {
    if (!/^\d+\.\d+\.\d+-agy\.\d+$/.test(releaseVersion)) {
      throw new Error('ORCA_FORK_RELEASE_VERSION must be a version such as 1.4.304-agy.1.')
    }
  }
  const version = releaseVersion || process.env.ORCA_LOCAL_BUILD_VERSION?.trim() || identity.version
  console.log(`[build:mac] local update version ${version}`)
  if (
    process.env.ORCA_SKIP_LOCAL_ORCAD_TEMPLATE !== '1' &&
    process.env.ORCA_REQUIRE_ORCAD_TEMPLATE !== '1'
  ) {
    const hostTarget = `darwin-${process.arch}`
    console.log(`[build:mac] building local orcad-template for ${hostTarget}`)
    execFileSync(
      process.execPath,
      [
        '--disable-warning=MODULE_TYPELESS_PACKAGE_JSON',
        resolve('config/scripts/orcad-distribution/template/build-orcad-template.mjs'),
        '--targets',
        hostTarget
      ],
      { stdio: 'inherit' }
    )
  }
  execFileSync(
    process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm',
    buildMacLocalElectronBuilderArgs({ extraArgs: [...macTargetArgs, '--publish', 'never'] }),
    {
      env: {
        ...process.env,
        ORCA_BUILD_COMMIT: process.env.ORCA_BUILD_COMMIT?.trim() || identity.commit,
        ORCA_LOCAL_BUILD_VERSION: version
      },
      stdio: 'inherit'
    }
  )
}
