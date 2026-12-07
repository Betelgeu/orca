import type { GalleryCard } from './html-library-gallery'

export type HistoryGroup = { key: string; date: number; bucket: string; cards: GalleryCard[] }

export function artifactHistoryGroups(cards: GalleryCard[], now = new Date()): HistoryGroup[] {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const yesterday = new Date(today)
  yesterday.setDate(today.getDate() - 1)
  const week = new Date(today)
  week.setDate(today.getDate() - ((today.getDay() + 6) % 7))
  const month = new Date(now.getFullYear(), now.getMonth(), 1)
  const days = new Map<string, HistoryGroup>()
  for (const card of cards.toSorted((a, b) => b.entry.updatedAt - a.entry.updatedAt)) {
    const date = new Date(card.entry.updatedAt)
    const key = [date.getFullYear(), date.getMonth() + 1, date.getDate()].join('-')
    const bucket =
      date >= today
        ? 'today'
        : date >= yesterday
          ? 'yesterday'
          : date >= week
            ? 'week'
            : date >= month
              ? 'month'
              : [date.getFullYear(), date.getMonth() + 1].join('-')
    const existing = days.get(key)
    if (existing) {
      existing.cards.push(card)
    } else {
      days.set(key, { key, date: date.getTime(), bucket, cards: [card] })
    }
  }
  return [...days.values()]
}
