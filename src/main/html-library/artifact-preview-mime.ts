import type { HtmlRevision } from '../../shared/html-library/html-library'

export function artifactPreviewMime(revision: HtmlRevision): string | undefined {
  const filename = revision.filename ?? revision.sources[0].path
  const extension = filename.split('.').at(-1)?.toLowerCase()
  const types: Record<string, string> = {
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    webp: 'image/webp',
    gif: 'image/gif',
    svg: 'image/svg+xml',
    pdf: 'application/pdf',
    md: 'text/markdown',
    markdown: 'text/markdown',
    txt: 'text/plain',
    csv: 'text/plain',
    json: 'text/plain',
    yaml: 'text/plain',
    yml: 'text/plain',
    diff: 'text/plain',
    patch: 'text/plain'
  }
  return extension && Object.hasOwn(types, extension) ? types[extension] : undefined
}
