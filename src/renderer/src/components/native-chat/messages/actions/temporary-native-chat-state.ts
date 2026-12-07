type SideChat = { sourceTabId: string; tabId: string; worktreeId: string; ready: boolean }

export function createTemporaryChatState<T extends SideChat>() {
  const sides = new Map<string, T>()
  const owners = new Map<string, string>()
  return {
    get: (sourceTabId: string): T | null => sides.get(sourceTabId) ?? null,
    owner: (tabId: string): string | null => owners.get(tabId) ?? null,
    open(side: T): void {
      sides.set(side.sourceTabId, side)
      owners.set(side.tabId, side.worktreeId)
    },
    settle(opening: T): T | null {
      if (sides.get(opening.sourceTabId) !== opening) {
        return null
      }
      const ready = { ...opening, ready: true }
      sides.set(opening.sourceTabId, ready)
      return ready
    },
    close(sourceTabId: string): T | null {
      const side = sides.get(sourceTabId)
      if (!side) {
        return null
      }
      sides.delete(sourceTabId)
      owners.delete(side.tabId)
      return side
    }
  }
}
