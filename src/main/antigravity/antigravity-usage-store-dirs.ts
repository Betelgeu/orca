import { readdir } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { isNativeChatScratchFolderName } from '../native-chat/conversation-files/native-chat-scratch-folder'

export function antigravityCanonicalUsageDirs(
  env: NodeJS.ProcessEnv = process.env,
  fallbackHome: string = homedir()
): string[] {
  const gemini =
    env.GEMINI_HOME?.trim() || join(env.HOME ?? env.USERPROFILE ?? fallbackHome, '.gemini')
  return [
    resolve(env.ANTIGRAVITY_CLI_DATA_DIR?.trim() || join(gemini, 'antigravity-cli')),
    resolve(gemini, 'antigravity')
  ]
}

export async function antigravityUsageStoreDirs(
  dataDirectory: string,
  env: NodeJS.ProcessEnv = process.env,
  fallbackHome: string = homedir()
): Promise<string[]> {
  const slotRoots = [join(dataDirectory, 'agy-sessions')]
  // On Windows a slot on another volume is placed under the CLI's Gemini directory.
  if (process.platform === 'win32') {
    slotRoots.push(join(env.HOME ?? env.USERPROFILE ?? fallbackHome, '.gemini', 'sessions'))
  }
  const slots = await Promise.all(
    slotRoots.map(async (root) => {
      const entries = await readdir(root, { withFileTypes: true }).catch(() => [])
      return entries
        .filter((entry) => entry.isDirectory() && isNativeChatScratchFolderName(entry.name))
        .map((entry) => join(root, entry.name))
        .sort()
    })
  )
  const dirs = [...slots.flat(), ...antigravityCanonicalUsageDirs(env, fallbackHome)]
  const seen = new Set<string>()
  return dirs.filter((dir) => {
    const key = process.platform === 'win32' ? dir.toLowerCase() : dir
    if (seen.has(key)) {
      return false
    }
    seen.add(key)
    return true
  })
}
