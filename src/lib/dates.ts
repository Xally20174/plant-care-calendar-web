/** Работа с датами в формате YYYY-MM-DD и подписи для интерфейса. */

import type { TaskKind } from '../api/types'

/** Период календаря по умолчанию — 7 дней, как на сервере. */
export const DEFAULT_CALENDAR_DAYS = 7

const MONTHS_GENITIVE = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря',
]

const WEEKDAYS_SHORT = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб']

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

/** Дата в формате YYYY-MM-DD по локальному календарю пользователя. */
export function toIsoDate(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

/** Сегодняшняя дата в формате YYYY-MM-DD. */
export function todayIso(): string {
  return toIsoDate(new Date())
}

/** Разобрать YYYY-MM-DD в UTC-полночь — так не бывает сдвигов из-за часовых поясов. */
function parseIsoDate(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day))
}

function formatUtcDate(date: Date): string {
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`
}

/** Прибавить к дате YYYY-MM-DD заданное число дней (может быть отрицательным). */
export function addDaysIso(iso: string, days: number): string {
  const date = parseIsoDate(iso)
  date.setUTCDate(date.getUTCDate() + days)
  return formatUtcDate(date)
}

/** «21 декабря 2026» — для заголовков групп в календаре. */
export function formatDateRu(iso: string): string {
  const date = parseIsoDate(iso)
  return `${date.getUTCDate()} ${MONTHS_GENITIVE[date.getUTCMonth()]} ${date.getUTCFullYear()}`
}

/** «21.12.2026» — компактная дата для карточек и подписей. */
export function formatShortDateRu(iso: string): string {
  const date = parseIsoDate(iso)
  return `${pad2(date.getUTCDate())}.${pad2(date.getUTCMonth() + 1)}.${date.getUTCFullYear()}`
}

/** Короткое название дня недели: «пн», «вт», … */
export function weekdayShortRu(iso: string): string {
  return WEEKDAYS_SHORT[parseIsoDate(iso).getUTCDay()]
}

/** Выбрать форму слова для числа: pluralRu(3, 'день', 'дня', 'дней') → 'дня'. */
export function pluralRu(count: number, one: string, few: string, many: string): string {
  const mod10 = Math.abs(count) % 10
  const mod100 = Math.abs(count) % 100
  if (mod10 === 1 && mod100 !== 11) return one
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few
  return many
}

/** «3 дня», «5 дней», «1 день». */
export function daysLabel(days: number): string {
  return `${days} ${pluralRu(days, 'день', 'дня', 'дней')}`
}

/** Название вида задачи для бейджа. */
export function taskKindLabel(kind: TaskKind): string {
  switch (kind) {
    case 'watering':
      return 'Полив'
    case 'fertilizing':
      return 'Подкормка'
    case 'custom':
      return 'Разовая'
  }
}
