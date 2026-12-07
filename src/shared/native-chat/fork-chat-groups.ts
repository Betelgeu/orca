export type ForkChatMember = { id: string; parent: string | null }

export type ForkChatGroup<T extends ForkChatMember> = { rootId: string; members: T[] }

/** Keep a whole family together at its first list position, even for nested forks. */
export function groupForkChats<T extends ForkChatMember>(
  entries: readonly T[]
): ForkChatGroup<T>[] {
  const byId = new Map(entries.map((entry) => [entry.id, entry]))
  const groups = new Map<string, ForkChatGroup<T>>()
  for (const entry of entries) {
    let rootId = entry.id
    const visited = new Set<string>()
    while (!visited.has(rootId)) {
      visited.add(rootId)
      const parent = byId.get(rootId)?.parent
      if (!parent || !byId.has(parent)) {
        break
      }
      if (visited.has(parent)) {
        rootId = [...visited].sort()[0]!
        break
      }
      rootId = parent
    }
    let group = groups.get(rootId)
    if (!group) {
      group = { rootId, members: [] }
      groups.set(rootId, group)
    }
    if (entry.id === rootId) {
      group.members.unshift(entry)
    } else {
      group.members.push(entry)
    }
  }
  return [...groups.values()]
}
