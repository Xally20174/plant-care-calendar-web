/** Вспомогательные функции для отображения календаря и растений. */

import type { CalendarEntry, Plant } from '../api/types'

export interface DayGroup {
  date: string
  items: CalendarEntry[]
}

/** Сгруппировать задачи календаря по дате срока (даты по возрастанию). */
export function groupByDueDate(items: CalendarEntry[]): DayGroup[] {
  const groups = new Map<string, CalendarEntry[]>()
  for (const item of items) {
    const existing = groups.get(item.due_date)
    if (existing) {
      existing.push(item)
    } else {
      groups.set(item.due_date, [item])
    }
  }
  return [...groups.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([date, groupItems]) => ({ date, items: groupItems }))
}

/**
 * Имя растения по id.
 * null — задача без привязки к растению; «Растение #id» — если растение не найдено.
 */
export function plantNameFor(plants: Plant[], plantId: number | null): string | null {
  if (plantId === null) return null
  const plant = plants.find((item) => item.id === plantId)
  return plant ? plant.name : `Растение #${plantId}`
}

/** Разобрать интервал в днях из поля ввода: целое число 1..365 или null. */
export function parseIntervalDays(raw: string): number | null {
  const trimmed = raw.trim()
  if (!/^\d+$/.test(trimmed)) return null
  const value = Number(trimmed)
  if (value < 1 || value > 365) return null
  return value
}
