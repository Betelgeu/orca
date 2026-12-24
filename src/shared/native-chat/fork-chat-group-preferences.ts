export const FORK_GROUP_COLORS = ['blue', 'purple', 'green', 'amber', 'red', 'gray'] as const
export type ForkGroupColor = (typeof FORK_GROUP_COLORS)[number]
export type ForkGroupSettings = { name: string; color: ForkGroupColor; collapsed: boolean }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isColor(value: unknown): value is ForkGroupColor {
  return FORK_GROUP_COLORS.some((color) => color === value)
}

export function decodeForkGroupPreferences(
  serialized: string | null
): Record<string, ForkGroupSettings> {
  try {
    const parsed: unknown = JSON.parse(serialized ?? '{}')
    if (!isRecord(parsed)) {
      return {}
    }
    return Object.fromEntries(
      Object.entries(parsed).flatMap(([key, value]) =>
        isRecord(value) &&
        typeof value.name === 'string' &&
        typeof value.collapsed === 'boolean' &&
        isColor(value.color)
          ? [[key, { name: value.name, color: value.color, collapsed: value.collapsed }]]
          : []
      )
    )
  } catch {
    return {}
  }
}
