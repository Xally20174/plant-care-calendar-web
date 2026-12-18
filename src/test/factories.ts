import type { Plant, Task } from '../api/types'
import { todayIso } from '../lib/dates'

/** Растение с разумными значениями по умолчанию — для тестов. */
export function makePlant(overrides: Partial<Plant> = {}): Plant {
  return {
    id: 1,
    name: 'Монстера',
    species: 'Monstera deliciosa',
    location: 'Гостиная',
    watering_interval_days: 3,
    fertilizing_interval_days: 14,
    last_watered_on: todayIso(),
    last_fertilized_on: null,
    notes: '',
    created_at: '2026-01-01T00:00:00+00:00',
    ...overrides,
  }
}

/** Задача ухода с разумными значениями по умолчанию — для тестов. */
export function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 1,
    plant_id: 1,
    kind: 'watering',
    title: 'Полить «Монстера»',
    due_date: todayIso(),
    status: 'pending',
    completed_on: null,
    created_at: '2026-01-01T00:00:00+00:00',
    ...overrides,
  }
}
