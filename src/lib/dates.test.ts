import { describe, expect, it } from 'vitest'
import {
  addDaysIso,
  daysLabel,
  DEFAULT_CALENDAR_DAYS,
  formatDateRu,
  formatShortDateRu,
  pluralRu,
  taskKindLabel,
  toIsoDate,
  todayIso,
  weekdayShortRu,
} from './dates'

describe('toIsoDate / todayIso', () => {
  it('форматирует локальную дату как YYYY-MM-DD', () => {
    expect(toIsoDate(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
    expect(toIsoDate(new Date(2026, 11, 31, 0, 1))).toBe('2026-12-31')
  })

  it('todayIso возвращает сегодняшнюю дату в формате YYYY-MM-DD', () => {
    expect(todayIso()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(todayIso()).toBe(toIsoDate(new Date()))
  })
})

describe('addDaysIso', () => {
  it.each([
    ['2026-12-18', 0, '2026-12-18'],
    ['2026-12-18', 3, '2026-12-21'],
    ['2026-12-18', 14, '2027-01-01'],
    ['2026-12-31', 1, '2027-01-01'],
    ['2026-03-01', -1, '2026-02-28'],
    ['2024-02-28', 1, '2024-02-29'],
    ['2026-01-01', -1, '2025-12-31'],
  ])('%s + %i дней = %s', (iso, days, expected) => {
    expect(addDaysIso(iso, days)).toBe(expected)
  })
})

describe('форматирование дат', () => {
  it('formatDateRu — «21 декабря 2026»', () => {
    expect(formatDateRu('2026-12-21')).toBe('21 декабря 2026')
    expect(formatDateRu('2026-01-01')).toBe('1 января 2026')
    expect(formatDateRu('2026-05-09')).toBe('9 мая 2026')
  })

  it('formatShortDateRu — «21.12.2026»', () => {
    expect(formatShortDateRu('2026-12-21')).toBe('21.12.2026')
    expect(formatShortDateRu('2026-01-05')).toBe('05.01.2026')
  })

  it('weekdayShortRu возвращает сокращённый день недели', () => {
    expect(weekdayShortRu('2026-12-18')).toBe('пт')
    expect(weekdayShortRu('2026-12-19')).toBe('сб')
    expect(weekdayShortRu('2026-12-20')).toBe('вс')
    expect(weekdayShortRu('2026-12-21')).toBe('пн')
  })

  it('период календаря по умолчанию — 7 дней', () => {
    expect(DEFAULT_CALENDAR_DAYS).toBe(7)
  })
})

describe('склонение числительных', () => {
  it.each([
    [1, 'день'],
    [2, 'дня'],
    [3, 'дня'],
    [4, 'дня'],
    [5, 'дней'],
    [10, 'дней'],
    [11, 'дней'],
    [12, 'дней'],
    [14, 'дней'],
    [21, 'день'],
    [22, 'дня'],
    [25, 'дней'],
    [101, 'день'],
    [111, 'дней'],
    [365, 'дней'],
  ])('daysLabel(%i) → «%s»', (days, word) => {
    expect(daysLabel(days)).toBe(`${days} ${word}`)
  })

  it('pluralRu работает с произвольными словами', () => {
    expect(pluralRu(1, 'яблоко', 'яблока', 'яблок')).toBe('яблоко')
    expect(pluralRu(2, 'яблоко', 'яблока', 'яблок')).toBe('яблока')
    expect(pluralRu(5, 'яблоко', 'яблока', 'яблок')).toBe('яблок')
  })
})

describe('taskKindLabel', () => {
  it('переводит вид задачи на русский', () => {
    expect(taskKindLabel('watering')).toBe('Полив')
    expect(taskKindLabel('fertilizing')).toBe('Подкормка')
    expect(taskKindLabel('custom')).toBe('Разовая')
  })
})
