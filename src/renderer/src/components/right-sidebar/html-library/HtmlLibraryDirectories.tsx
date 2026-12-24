import { FolderPlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { useTranslate } from '@/i18n/use-translate'

export function HtmlLibraryDirectories({
  open,
  setOpen,
  directories,
  remove,
  add
}: {
  open: boolean
  setOpen: (open: boolean) => void
  directories: string[]
  remove: (path: string) => void
  add: () => void
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent aria-describedby={undefined}>
        <DialogTitle>{t('htmlLibrary.folders', 'Watched folders')}</DialogTitle>
        <div className="scrollbar-sleek max-h-72 space-y-2 overflow-auto">
          {directories.map((path) => (
            <div className="flex items-center gap-2" key={path}>
              <span className="min-w-0 flex-1 truncate text-xs" title={path}>
                {path}
              </span>
              <Button variant="ghost" size="xs" onClick={() => remove(path)}>
                {t('htmlLibrary.removeFolder', 'Remove')}
              </Button>
            </div>
          ))}
        </div>
        <Button variant="outline" onClick={() => add()}>
          <FolderPlus />
          {t('htmlLibrary.addFolder', 'Add folder')}
        </Button>
      </DialogContent>
    </Dialog>
  )
}
