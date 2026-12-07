import { createHash } from 'node:crypto'
import { constants } from 'node:fs'
import { lstat, open, realpath } from 'node:fs/promises'
import { basename, extname, isAbsolute, relative, sep } from 'node:path'
import type { HtmlRevision, HtmlSource } from '../../shared/html-library/html-library'
import { artifactCategory } from '../../shared/html-library/html-library'
import { readLocalFileBounded } from '../filesystem/local-file-io/local-regular-file-read'
import type { RootContent, ElementContent } from 'hast'

const MAX_BYTES = 8 * 1024 * 1024
const MAX_ARTIFACT_BYTES = 64 * 1024 * 1024
export const digest = (bytes: Buffer | string): string =>
  createHash('sha256').update(bytes).digest('hex')
const inside = (root: string, path: string): boolean => {
  const rel = relative(root, path)
  return Boolean(rel) && !isAbsolute(rel) && rel !== '..' && !rel.startsWith(`..${sep}`)
}

export async function readLibraryHtml(
  path: string,
  root?: string
): Promise<{ bytes: Buffer; path: string }> {
  if (artifactCategory(path) !== 'html') {
    throw new Error('Expected an absolute HTML file')
  }
  return readLibraryArtifact(path, root, true)
}

export async function readLibraryArtifact(
  path: string,
  root?: string,
  html = artifactCategory(path) === 'html'
): Promise<{ bytes: Buffer; path: string }> {
  if (!isAbsolute(path)) {
    throw new Error('Expected an absolute artifact path')
  }
  const maxBytes = html ? MAX_BYTES : MAX_ARTIFACT_BYTES
  const canonical = await realpath(path)
  const canonicalRoot = root ? await realpath(root) : undefined
  if (canonicalRoot && !inside(canonicalRoot, canonical)) {
    throw new Error('HTML path is outside the authorized root')
  }
  const initial = await lstat(path)
  if (!initial.isFile() || initial.isSymbolicLink()) {
    throw new Error('Expected a regular HTML file')
  }
  const handle = await open(
    canonical,
    constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0)
  )
  try {
    const stat = await handle.stat()
    if (
      !stat.isFile() ||
      stat.size > maxBytes ||
      stat.ino !== initial.ino ||
      stat.dev !== initial.dev
    ) {
      throw new Error('Invalid HTML file')
    }
    const bytes = await readLocalFileBounded(handle, maxBytes, stat.size)
    const latest = await lstat(path)
    if (
      latest.ino !== stat.ino ||
      latest.dev !== stat.dev ||
      latest.mtimeMs !== stat.mtimeMs ||
      latest.size !== stat.size ||
      (await realpath(path)) !== canonical ||
      (root && (await realpath(root)) !== canonicalRoot)
    ) {
      throw new Error('HTML file changed during read')
    }
    if (html) {
      new TextDecoder('utf-8', { fatal: true }).decode(bytes)
      if (bytes.includes(0)) {
        throw new Error('Expected UTF-8 HTML')
      }
    }
    return { bytes, path: canonical }
  } finally {
    await handle.close()
  }
}

export async function describeArtifact(bytes: Buffer, source: HtmlSource): Promise<HtmlRevision> {
  const category = artifactCategory(source.path)
  const filename = basename(source.path)
  if (category === 'html') {
    return { ...(await describeHtml(bytes, source)), category, filename }
  }
  const hash = digest(bytes)
  return {
    hash,
    normalizedHash: hash,
    size: bytes.length,
    title: filename,
    filename,
    category,
    summary: '',
    sources: [source],
    createdAt: source.observedAt
  }
}

function visibleText(nodes: (RootContent | ElementContent)[]): string {
  const stack = nodes.toReversed()
  const parts: string[] = []
  let length = 0
  while (stack.length && length < 1600) {
    const node = stack.pop()!
    if (node.type === 'text') {
      const segment = node.value.slice(0, 1600 - length)
      parts.push(segment)
      length += segment.length
    } else if (
      node.type === 'element' &&
      !['script', 'style', 'pre', 'code', 'svg', 'math', 'template', 'noscript', 'head'].includes(
        node.tagName
      ) &&
      !node.properties.hidden
    ) {
      for (let i = node.children.length - 1; i >= 0; i--) {
        stack.push(node.children[i])
      }
    }
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim()
}

export async function describeHtml(bytes: Buffer, source: HtmlSource): Promise<HtmlRevision> {
  const { fromHtmlIsomorphic } = await import('hast-util-from-html-isomorphic')
  const html = bytes.toString('utf8')
  const tree = fromHtmlIsomorphic(html)
  const stack = tree.children.toReversed()
  let title = ''
  let heading = ''
  while (stack.length && !title) {
    const node = stack.pop()!
    if (node.type !== 'element') {
      continue
    }
    if (node.tagName === 'title') {
      title = visibleText(node.children)
    }
    if (node.tagName === 'h1' && !heading) {
      heading = visibleText(node.children)
    }
    if (!['script', 'style', 'pre', 'code', 'svg', 'template'].includes(node.tagName)) {
      for (let i = node.children.length - 1; i >= 0; i--) {
        stack.push(node.children[i])
      }
    }
  }
  title = (title || heading || basename(source.path, extname(source.path))).slice(0, 180)
  const normalized = html
    .replace(/^\uFEFF/, '')
    .split(/(<(?:script|style|pre|svg)\b[^>]*>[\s\S]*?<\/(?:script|style|pre|svg)\s*>)/gi)
    .map((part, i) => (i % 2 ? part : part.replace(/\r\n/g, '\n')))
    .join('')
  return {
    hash: digest(bytes),
    normalizedHash: digest(normalized),
    size: bytes.length,
    title,
    summary: visibleText(tree.children).slice(0, 240),
    sources: [source],
    createdAt: source.observedAt
  }
}
