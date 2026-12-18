/**
 * Фейковый сервер «Календарь ухода за растениями» в памяти для UI-тестов.
 *
 * Повторяет контракт настоящего сервера из ЛР6: CRUD растений, регулярные
 * и разовые задачи, выполнение задач с созданием следующей, календарь
 * с просроченными задачами и ошибки в формате { detail }.
 */

import type { CalendarEntry, Plant, Task } from '../api/types'
import { addDaysIso, todayIso } from '../lib/dates'
import { makeTask } from './factories'

export interface FakeFailure {
  method: string
  path: string
  status: number
  detail: string
}

export interface FakeCall {
  method: string
  url: string
  body: unknown
}

export interface FakeServer {
  plants: Plant[]
  tasks: Task[]
  calls: FakeCall[]
  fetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
  /** Следующий подходящий запрос завершится ошибкой. */
  failNext: (failure: FakeFailure) => void
}

type JsonBody = Record<string, unknown>

function jsonResponse(status: number, body?: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response
}

function errorResponse(status: number, detail: string): Response {
  return jsonResponse(status, { detail })
}

function wateringTitle(name: string): string {
  return `Полить «${name}»`
}

function fertilizingTitle(name: string): string {
  return `Подкормить «${name}»`
}

export function createFakeServer(initial: { plants?: Plant[]; tasks?: Task[] } = {}): FakeServer {
  const plants: Plant[] = (initial.plants ?? []).map((plant) => ({ ...plant }))
  const tasks: Task[] = (initial.tasks ?? []).map((task) => ({ ...task }))
  const calls: FakeCall[] = []
  const failures: FakeFailure[] = []

  let nextPlantId = Math.max(0, ...plants.map((plant) => plant.id)) + 1
  let nextTaskId = Math.max(0, ...tasks.map((task) => task.id)) + 1

  function addPendingTask(
    plantId: number,
    kind: 'watering' | 'fertilizing',
    title: string,
    dueDate: string,
  ): void {
    tasks.push(
      makeTask({
        id: nextTaskId++,
        plant_id: plantId,
        kind,
        title,
        due_date: dueDate,
        status: 'pending',
        completed_on: null,
      }),
    )
  }

  async function handle(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
    const url = new URL(String(input))
    const method = (init?.method ?? 'GET').toUpperCase()
    const body: JsonBody = init?.body ? (JSON.parse(String(init.body)) as JsonBody) : {}
    calls.push({ method, url: url.toString(), body: init?.body ? body : undefined })

    const path = url.pathname
    const today = todayIso()

    const failureIndex = failures.findIndex(
      (failure) => failure.method === method && failure.path === path,
    )
    if (failureIndex >= 0) {
      const failure = failures.splice(failureIndex, 1)[0]
      return errorResponse(failure.status, failure.detail)
    }

    // ------------------------------------------------------------ сервис

    if (method === 'GET' && path === '/health') {
      return jsonResponse(200, { status: 'ok' })
    }

    // ------------------------------------------------------------ растения

    if (method === 'GET' && path === '/plants') {
      return jsonResponse(200, plants)
    }

    if (method === 'POST' && path === '/plants') {
      const name = String(body.name ?? '')
      const watering = Number(body.watering_interval_days)
      const fertilizing =
        body.fertilizing_interval_days == null ? null : Number(body.fertilizing_interval_days)
      const lastWatered =
        typeof body.last_watered_on === 'string' && body.last_watered_on
          ? body.last_watered_on
          : today
      const lastFertilized =
        typeof body.last_fertilized_on === 'string' && body.last_fertilized_on
          ? body.last_fertilized_on
          : fertilizing !== null
            ? today
            : null

      const plant: Plant = {
        id: nextPlantId++,
        name,
        species: typeof body.species === 'string' ? body.species : null,
        location: typeof body.location === 'string' ? body.location : null,
        watering_interval_days: watering,
        fertilizing_interval_days: fertilizing,
        last_watered_on: lastWatered,
        last_fertilized_on: lastFertilized,
        notes: typeof body.notes === 'string' ? body.notes : '',
        created_at: new Date().toISOString(),
      }
      plants.push(plant)
      addPendingTask(plant.id, 'watering', wateringTitle(name), addDaysIso(lastWatered, watering))
      if (fertilizing !== null && lastFertilized !== null) {
        addPendingTask(
          plant.id,
          'fertilizing',
          fertilizingTitle(name),
          addDaysIso(lastFertilized, fertilizing),
        )
      }
      return jsonResponse(201, plant)
    }

    const plantTasksMatch = /^\/plants\/(\d+)\/tasks$/.exec(path)
    if (method === 'GET' && plantTasksMatch) {
      const plantId = Number(plantTasksMatch[1])
      if (!plants.some((plant) => plant.id === plantId)) {
        return errorResponse(404, `Растение с id=${plantId} не найдено`)
      }
      return jsonResponse(
        200,
        tasks.filter((task) => task.plant_id === plantId),
      )
    }

    const plantMatch = /^\/plants\/(\d+)$/.exec(path)
    if (plantMatch) {
      const plantId = Number(plantMatch[1])
      const plant = plants.find((item) => item.id === plantId)
      if (!plant) {
        return errorResponse(404, `Растение с id=${plantId} не найдено`)
      }

      if (method === 'GET') {
        return jsonResponse(200, plant)
      }

      if (method === 'DELETE') {
        plants.splice(plants.indexOf(plant), 1)
        for (let index = tasks.length - 1; index >= 0; index -= 1) {
          if (tasks[index].plant_id === plantId) tasks.splice(index, 1)
        }
        return jsonResponse(204)
      }

      if (method === 'PATCH') {
        if (typeof body.name === 'string') plant.name = body.name
        if ('species' in body) {
          plant.species = typeof body.species === 'string' ? body.species : null
        }
        if ('location' in body) {
          plant.location = typeof body.location === 'string' ? body.location : null
        }
        if ('notes' in body) plant.notes = typeof body.notes === 'string' ? body.notes : ''
        if (typeof body.watering_interval_days === 'number') {
          plant.watering_interval_days = body.watering_interval_days
          const due = addDaysIso(plant.last_watered_on, plant.watering_interval_days)
          const pending = tasks.find(
            (task) =>
              task.plant_id === plantId && task.kind === 'watering' && task.status === 'pending',
          )
          if (pending) {
            pending.due_date = due
          } else {
            addPendingTask(plantId, 'watering', wateringTitle(plant.name), due)
          }
        }
        if ('fertilizing_interval_days' in body) {
          const interval =
            body.fertilizing_interval_days == null ? null : Number(body.fertilizing_interval_days)
          plant.fertilizing_interval_days = interval
          const pendingIndex = tasks.findIndex(
            (task) =>
              task.plant_id === plantId && task.kind === 'fertilizing' && task.status === 'pending',
          )
          if (interval === null) {
            if (pendingIndex >= 0) tasks.splice(pendingIndex, 1)
          } else {
            if (!plant.last_fertilized_on) plant.last_fertilized_on = today
            const due = addDaysIso(plant.last_fertilized_on, interval)
            if (pendingIndex >= 0) {
              tasks[pendingIndex].due_date = due
            } else {
              addPendingTask(plantId, 'fertilizing', fertilizingTitle(plant.name), due)
            }
          }
        }
        for (const task of tasks) {
          if (task.plant_id !== plantId || task.status !== 'pending') continue
          if (task.kind === 'watering') task.title = wateringTitle(plant.name)
          if (task.kind === 'fertilizing') task.title = fertilizingTitle(plant.name)
        }
        return jsonResponse(200, plant)
      }
    }

    // ------------------------------------------------------------ задачи

    if (method === 'GET' && path === '/tasks') {
      const plantParam = url.searchParams.get('plant_id')
      if (plantParam === null) return jsonResponse(200, tasks)
      const plantId = Number(plantParam)
      if (!plants.some((plant) => plant.id === plantId)) {
        return errorResponse(404, `Растение с id=${plantId} не найдено`)
      }
      return jsonResponse(
        200,
        tasks.filter((task) => task.plant_id === plantId),
      )
    }

    if (method === 'POST' && path === '/tasks') {
      const plantId = body.plant_id == null ? null : Number(body.plant_id)
      if (plantId !== null && !plants.some((plant) => plant.id === plantId)) {
        return errorResponse(404, `Растение с id=${plantId} не найдено`)
      }
      const task = makeTask({
        id: nextTaskId++,
        plant_id: plantId,
        kind: 'custom',
        title: String(body.title ?? ''),
        due_date: String(body.due_date ?? ''),
      })
      tasks.push(task)
      return jsonResponse(201, task)
    }

    const completeMatch = /^\/tasks\/(\d+)\/complete$/.exec(path)
    if (method === 'POST' && completeMatch) {
      const taskId = Number(completeMatch[1])
      const task = tasks.find((item) => item.id === taskId)
      if (!task) return errorResponse(404, `Задача с id=${taskId} не найдена`)
      if (task.status === 'done') {
        return errorResponse(409, `Задача с id=${taskId} уже выполнена`)
      }
      task.status = 'done'
      task.completed_on = today

      if (task.kind !== 'custom' && task.plant_id !== null) {
        const plant = plants.find((item) => item.id === task.plant_id)
        if (plant) {
          if (task.kind === 'watering') {
            plant.last_watered_on = today
            addPendingTask(
              plant.id,
              'watering',
              wateringTitle(plant.name),
              addDaysIso(today, plant.watering_interval_days),
            )
          } else {
            plant.last_fertilized_on = today
            if (plant.fertilizing_interval_days !== null) {
              addPendingTask(
                plant.id,
                'fertilizing',
                fertilizingTitle(plant.name),
                addDaysIso(today, plant.fertilizing_interval_days),
              )
            }
          }
        }
      }
      return jsonResponse(200, task)
    }

    const taskMatch = /^\/tasks\/(\d+)$/.exec(path)
    if (method === 'DELETE' && taskMatch) {
      const taskId = Number(taskMatch[1])
      const index = tasks.findIndex((item) => item.id === taskId)
      if (index < 0) return errorResponse(404, `Задача с id=${taskId} не найдена`)
      if (tasks[index].kind !== 'custom') {
        return errorResponse(
          409,
          'Удалить вручную можно только разовую задачу; регулярные задачи удаляются вместе с растением',
        )
      }
      tasks.splice(index, 1)
      return jsonResponse(204)
    }

    // ------------------------------------------------------------ календарь

    if (method === 'GET' && path === '/calendar') {
      const start = url.searchParams.get('start') ?? today
      const end = url.searchParams.get('end') ?? addDaysIso(start, 6)
      if (end < start) {
        return errorResponse(422, 'Дата окончания периода раньше даты начала')
      }
      const days =
        (Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000 + 1
      if (days > 366) {
        return errorResponse(422, 'Период календаря не может превышать 366 дней')
      }

      const plantParam = url.searchParams.get('plant_id')
      const plantId = plantParam === null ? null : Number(plantParam)
      if (plantId !== null && !plants.some((plant) => plant.id === plantId)) {
        return errorResponse(404, `Растение с id=${plantId} не найдено`)
      }

      const items: CalendarEntry[] = tasks
        .filter(
          (task) =>
            (task.due_date >= start && task.due_date <= end) ||
            (task.status === 'pending' && task.due_date < start),
        )
        .filter((task) => plantId === null || task.plant_id === plantId)
        .sort((left, right) => left.due_date.localeCompare(right.due_date) || left.id - right.id)
        .map((task) => ({
          ...task,
          overdue: task.status === 'pending' && task.due_date < today,
        }))

      return jsonResponse(200, { from_date: start, to_date: end, items })
    }

    return errorResponse(404, 'Not Found')
  }

  return {
    plants,
    tasks,
    calls,
    fetch: handle,
    failNext(failure: FakeFailure) {
      failures.push(failure)
    },
  }
}
