import { ApiError } from './errors'
import type {
  Calendar,
  CalendarQuery,
  CustomTaskPayload,
  Plant,
  PlantCreatePayload,
  PlantUpdatePayload,
  Task,
} from './types'

function networkErrorMessage(baseUrl: string): string {
  return `Не удалось подключиться к серверу ${baseUrl}. Проверьте, что он запущен, и адрес указан верно.`
}

/** Превратить неуспешный HTTP-ответ сервера в ApiError с понятным текстом. */
async function toApiError(response: Response): Promise<ApiError> {
  let message = `Ошибка сервера (код ${response.status})`
  try {
    const data: unknown = await response.json()
    if (data && typeof data === 'object' && 'detail' in data) {
      const detail = (data as { detail: unknown }).detail
      if (typeof detail === 'string' && detail) {
        message = detail
      } else if (Array.isArray(detail)) {
        // Ошибки валидации FastAPI: [{"loc": [...], "msg": "..."}]
        const parts = detail.map((item) =>
          item && typeof item === 'object' && 'msg' in item
            ? String((item as { msg: unknown }).msg)
            : String(item),
        )
        if (parts.length > 0) message = parts.join('; ')
      }
    }
  } catch {
    // Тело ответа не JSON — оставляем общее сообщение с кодом.
  }
  return new ApiError(response.status, message)
}

interface RequestOptions {
  method?: string
  body?: unknown
}

/**
 * Клиент REST API сервера «Календарь ухода за растениями».
 *
 * Один метод — один эндпоинт сервера. Любая неудача (сеть или код ответа
 * не 2xx) превращается в ApiError, поэтому вызывающий код обрабатывает
 * ошибки единообразно.
 */
export class CareApiClient {
  readonly baseUrl: string

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, '')
  }

  private async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const { method = 'GET', body } = options

    let response: Response
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        method,
        headers:
          body !== undefined
            ? { Accept: 'application/json', 'Content-Type': 'application/json' }
            : { Accept: 'application/json' },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      })
    } catch {
      throw new ApiError(0, networkErrorMessage(this.baseUrl))
    }

    if (!response.ok) {
      throw await toApiError(response)
    }

    // 204 No Content (удаление) — тела ответа нет.
    if (response.status === 204) {
      return undefined as T
    }

    return (await response.json()) as T
  }

  // ------------------------------------------------------------------ сервис

  checkHealth(): Promise<{ status: string }> {
    return this.request('/health')
  }

  // ------------------------------------------------------------------ растения

  listPlants(): Promise<Plant[]> {
    return this.request('/plants')
  }

  getPlant(plantId: number): Promise<Plant> {
    return this.request(`/plants/${plantId}`)
  }

  createPlant(payload: PlantCreatePayload): Promise<Plant> {
    return this.request('/plants', { method: 'POST', body: payload })
  }

  updatePlant(plantId: number, payload: PlantUpdatePayload): Promise<Plant> {
    return this.request(`/plants/${plantId}`, { method: 'PATCH', body: payload })
  }

  deletePlant(plantId: number): Promise<void> {
    return this.request(`/plants/${plantId}`, { method: 'DELETE' })
  }

  listPlantTasks(plantId: number): Promise<Task[]> {
    return this.request(`/plants/${plantId}/tasks`)
  }

  // ------------------------------------------------------------------ задачи

  listTasks(plantId?: number): Promise<Task[]> {
    if (plantId === undefined) {
      return this.request('/tasks')
    }
    return this.request(`/tasks?plant_id=${encodeURIComponent(plantId)}`)
  }

  createCustomTask(payload: CustomTaskPayload): Promise<Task> {
    return this.request('/tasks', { method: 'POST', body: payload })
  }

  completeTask(taskId: number): Promise<Task> {
    return this.request(`/tasks/${taskId}/complete`, { method: 'POST' })
  }

  deleteCustomTask(taskId: number): Promise<void> {
    return this.request(`/tasks/${taskId}`, { method: 'DELETE' })
  }

  // ------------------------------------------------------------------ календарь

  getCalendar(query: CalendarQuery = {}): Promise<Calendar> {
    const params = new URLSearchParams()
    if (query.start) params.set('start', query.start)
    if (query.end) params.set('end', query.end)
    if (query.plantId !== undefined) params.set('plant_id', String(query.plantId))
    const search = params.toString()
    return this.request(`/calendar${search ? `?${search}` : ''}`)
  }
}
