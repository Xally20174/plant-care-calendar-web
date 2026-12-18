import { describe, expect, it } from 'vitest'
import type { CalendarEntry } from '../api/types'
import { makePlant } from '../test/factories'
import { groupByDueDate, parseIntervalDays, plantNameFor } from './calendar'

function entry(id: number, dueDate: string): CalendarEntry {
  return {
    id,
    plant_id: 1,
    kind: 'watering',
    title: `Задача ${id}`,
    due_date: dueDate,
    status: 'pending',
    completed_on: null,
    created_at: '2026-01-01T00:00:00+00:00',
    overdue: false,
  }
}

describe('groupByDueDate', () => {
  it('возвращает пустой список для пустого календаря', () => {
    expect(groupByDueDate([])).toEqual([])
  })

  it('группирует задачи по дате и сортирует даты по возрастанию', () => {
    const items = [entry(1, '2026-12-21'), entry(2, '2026-12-18'), entry(3, '2026-12-21')]
    const groups = groupByDueDate(items)

    expect(groups.map((group) => group.date)).toEqual(['2026-12-18', '2026-12-21'])
    expect(groups[0].items.map((item) => item.id)).toEqual([2])
    expect(groups[1].items.map((item) => item.id)).toEqual([1, 3])
  })

  it('не изменяет исходный массив', () => {
    const items = [entry(1, '2026-12-21'), entry(2, '2026-12-18')]
    groupByDueDate(items)
    expect(items.map((item) => item.id)).toEqual([1, 2])
  })
})

describe('plantNameFor', () => {
  const plants = makePlantList()

  it('возвращает null для задачи без растения', () => {
    expect(plantNameFor(plants, null)).toBeNull()
  })

  it('возвращает имя найденного растения', () => {
    expect(plantNameFor(plants, 2)).toBe('Кактус')
  })

  it('возвращает подпись с id, если растение не найдено', () => {
    expect(plantNameFor(plants, 99)).toBe('Растение #99')
  })
})

function makePlantList() {
  return [makePlant({ id: 1, name: 'Монстера' }), makePlant({ id: 2, name: 'Кактус' })]
}

describe('parseIntervalDays', () => {
  it.each([
    ['7', 7],
    [' 1 ', 1],
    ['365', 365],
    ['07', 7],
  ])('принимает «%s» → %i', (raw, expected) => {
    expect(parseIntervalDays(raw)).toBe(expected)
  })

  it.each(['', '   ', '0', '366', '-1', '1.5', 'abc', '3 дня'])('отклоняет «%s»', (raw) => {
    expect(parseIntervalDays(raw)).toBeNull()
  })
})
