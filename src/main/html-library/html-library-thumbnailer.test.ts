import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'
import { HtmlLibraryStore } from './html-library-store'
import { HtmlLibraryThumbnailer } from './html-library-thumbnailer'

it('serializes rendering, deduplicates concurrent requests and reuses the durable hash cache', async () => {
  const root = await mkdtemp(join(tmpdir(), 'orca-html-thumbnail-'))
  try {
    const library = new HtmlLibraryStore(join(root, 'library'))
    const first = join(root, 'first.html')
    const second = join(root, 'second.html')
    await writeFile(first, '<title>One</title>')
    await writeFile(second, '<title>Two</title>')
    for (const path of [first, second]) {
      await library.capture({ path, host: 'local', kind: 'manual', observedAt: 1 })
    }
    const [a, b] = (await library.list()).entries.map((entry) => entry.revisions[0].hash)
    let active = 0
    const rendered: string[] = []
    const render = async (html: string): Promise<Buffer> => {
      expect(active).toBe(0)
      active++
      rendered.push(html)
      await Promise.resolve()
      active--
      return Buffer.from('png')
    }
    const thumbnails = new HtmlLibraryThumbnailer(library, render)
    expect(await Promise.all([thumbnails.read(a), thumbnails.read(a), thumbnails.read(b)])).toEqual(
      ['data:image/png;base64,cG5n', 'data:image/png;base64,cG5n', 'data:image/png;base64,cG5n']
    )
    expect(rendered).toEqual(['<title>One</title>', '<title>Two</title>'])
    expect(await readFile(join(library.root, 'thumbnails', `${a}-light.png`), 'utf8')).toBe('png')
    expect(await thumbnails.read(a, 'dark')).toBe('data:image/png;base64,cG5n')
    expect(await readFile(join(library.root, 'thumbnails', `${a}-dark.png`), 'utf8')).toBe('png')
    expect(rendered).toEqual(['<title>One</title>', '<title>Two</title>', '<title>One</title>'])
    const neverRender = vi.fn(render)
    const reopened = new HtmlLibraryThumbnailer(new HtmlLibraryStore(library.root), neverRender)
    expect(await reopened.read(a)).toBe('data:image/png;base64,cG5n')
    expect(neverRender).not.toHaveBeenCalled()
    await expect(reopened.read('../index.json')).rejects.toThrow('Invalid thumbnail hash')
    await expect(reopened.read('0'.repeat(64))).rejects.toThrow('Unknown HTML revision')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
