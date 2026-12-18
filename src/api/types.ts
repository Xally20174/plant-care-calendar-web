/** Типы данных, повторяющие модели сервера «Календарь ухода за растениями». */

export type TaskKind = 'watering' | 'fertilizing' | 'custom'

export type TaskStatus = 'pending' | 'done'

/** Растение в коллекции. */
export interface Plant {
  id: number
  name: string
  species: string | null
  location: string | null
  watering_interval_days: number
  fertilizing_interval_days: number | null
  last_watered_on: string
  last_fertilized_on: string | null
  notes: string
  created_at: string
}

/** Данные для добавления растения. */
export interface PlantCreatePayload {
  name: string
  species?: string | null
  location?: string | null
  watering_interval_days: number
  fertilizing_interval_days?: number | null
  last_watered_on?: string | null
  last_fertilized_on?: string | null
  notes?: string
}

/** Данные для частичного изменения растения (меняются только переданные поля). */
export interface PlantUpdatePayload {
  name?: string
  species?: string | null
  location?: string | null
  watering_interval_days?: number
  fertilizing_interval_days?: number | null
  notes?: string
}

/** Задача ухода. */
export interface Task {
  id: number
  plant_id: number | null
  kind: TaskKind
  title: string
  due_date: string
  status: TaskStatus
  completed_on: string | null
  created_at: string
}

/** Задача в календаре с признаком просроченности. */
export interface CalendarEntry extends Task {
  overdue: boolean
}

/** Календарь задач за период. */
export interface Calendar {
  from_date: string
  to_date: string
  items: CalendarEntry[]
}

/** Данные для создания разовой задачи. */
export interface CustomTaskPayload {
  plant_id?: number | null
  title: string
  due_date: string
}

/** Параметры запроса календаря. */
export interface CalendarQuery {
  start?: string
  end?: string
  plantId?: number
}
