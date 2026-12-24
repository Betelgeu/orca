export function downloadFilename(...candidates: (string | undefined)[]): string {
  for (const candidate of [...candidates, 'report']) {
    let stem = candidate
      ?.normalize('NFKC')
      .replace(/[\\/:*?"<>|\p{Cc}\p{Cf}]/gu, '_')
      .trim()
      .replace(/[. ]+$/, '')
      .replace(/(?:\.html)+$/i, '')
      .replace(/[. ]+$/, '')
    if (!stem) {
      continue
    }
    if (
      /^(?:con|prn|aux|nul|com[0-9]|lpt[0-9]|conin\$|conout\$)$/i.test(stem.split('.')[0].trimEnd())
    ) {
      stem = `_${stem}`
    }
    return `${Array.from(stem)
      .slice(0, 60)
      .join('')
      .replace(/[. ]+$/, '')}.html`
  }
  return 'report.html'
}
