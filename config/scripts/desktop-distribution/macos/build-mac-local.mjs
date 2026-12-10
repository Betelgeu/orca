import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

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
    identity.version = releaseVersion
  }
  console.log(`[build:mac] local update version ${identity.version}`)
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
    [
      'exec',
      'electron-builder',
      '--config',
      'config/electron-builder.config.cjs',
      '--mac',
      ...macTargetArgs,
      '--publish',
      'never'
    ],
    {
      env: {
        ...process.env,
        ORCA_BUILD_COMMIT: identity.commit,
        ORCA_LOCAL_BUILD_VERSION: identity.version
      },
      stdio: 'inherit'
    }
  )
}
