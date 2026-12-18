import { afterEach, describe, expect, it, vi } from 'vitest'
import { CareApiClient } from './client'
import { ApiError, getErrorMessage } from './errors'

function respond(status: number, body?: unknown) {
  const json = vi.fn().mockResolvedValue(body)
  const fetchMock = vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json,
  })
  vi.stubGlobal('fetch', fetchMock)
  return { fetchMock, json }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('CareApiClient', () => {
  const base = 'http://localhost:8000'
  const api = new CareApiClient(`${base}///`)

  it('срезает завершающие слэши из адреса сервера', () => {
    expect(api.baseUrl).toBe(base)
  })

  it('checkHealth: GET /health с Accept: application/json', async () => {
    const { fetchMock } = respond(200, { status: 'ok' })
    await expect(api.checkHealth()).resolves.toEqual({ status: 'ok' })
    expect(fetchMock).toHaveBeenCalledWith(`${base}/health`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      body: undefined,
    })
  })

  it('listPlants / getPlant / listPlantTasks используют GET и нужные пути', async () => {
    const { fetchMock } = respond(200, [])
    await api.listPlants()
    await api.getPlant(7)
    await api.listPlantTasks(7)

    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      `${base}/plants`,
      `${base}/plants/7`,
      `${base}/plants/7/tasks`,
    ])
  })

  it('createPlant: POST с JSON-телом и Content-Type', async () => {
    const { fetchMock } = respond(201, { id: 1 })
    const payload = { name: 'Монстера', watering_interval_days: 3, fertilizing_interval_days: 14 }
    await api.createPlant(payload)

    expect(fetchMock).toHaveBeenCalledWith(`${base}/plants`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
  })

  it('updatePlant: PATCH /plants/:id', async () => {
    const { fetchMock } = respond(200, { id: 5 })
    await api.updatePlant(5, { watering_interval_days: 10 })

    expect(fetchMock).toHaveBeenCalledWith(`${base}/plants/5`, {
      method: 'PATCH',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ watering_interval_days: 10 }),
    })
  })

  it('deletePlant: DELETE и пустой результат при 204', async () => {
    const { fetchMock, json } = respond(204)
    await expect(api.deletePlant(5)).resolves.toBeUndefined()

    expect(fetchMock).toHaveBeenCalledWith(`${base}/plants/5`, {
      method: 'DELETE',
      headers: { Accept: 'application/json' },
      body: undefined,
    })
    expect(json).not.toHaveBeenCalled()
  })

  it('listTasks: без plantId — /tasks, с plantId — query-параметр plant_id', async () => {
    const { fetchMock } = respond(200, [])
    await api.listTasks()
    await api.listTasks(3)

    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      `${base}/tasks`,
      `${base}/tasks?plant_id=3`,
    ])
  })

  it('createCustomTask: POST /tasks с телом', async () => {
    const { fetchMock } = respond(201, { id: 1 })
    const payload = { plant_id: null, title: 'Пересадить', due_date: '2026-12-25' }
    await api.createCustomTask(payload)

    expect(fetchMock).toHaveBeenCalledWith(`${base}/tasks`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
  })

  it('completeTask: POST /tasks/:id/complete без тела', async () => {
    const { fetchMock } = respond(200, { id: 4, status: 'done' })
    await expect(api.completeTask(4)).resolves.toMatchObject({ status: 'done' })

    expect(fetchMock).toHaveBeenCalledWith(`${base}/tasks/4/complete`, {
      method: 'POST',
      headers: { Accept: 'application/json' },
      body: undefined,
    })
  })

  it('deleteCustomTask: DELETE /tasks/:id', async () => {
    const { fetchMock } = respond(204)
    await expect(api.deleteCustomTask(9)).resolves.toBeUndefined()
    expect(fetchMock).toHaveBeenCalledWith(
      `${base}/tasks/9`,
      expect.objectContaining({
        method: 'DELETE',
      }),
    )
  })

  it('getCalendar: без параметров — /calendar, с параметрами — query-строка', async () => {
    const { fetchMock } = respond(200, {
      from_date: '2026-12-18',
      to_date: '2026-12-24',
      items: [],
    })
    await api.getCalendar()
    await api.getCalendar({ start: '2026-12-01', end: '2026-12-31', plantId: 2 })

    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      `${base}/calendar`,
      `${base}/calendar?start=2026-12-01&end=2026-12-31&plant_id=2`,
    ])
  })

  it('сетевой сбой превращается в ApiError со status=0', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))

    const error = await api.listPlants().catch((err: unknown) => err)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toBeInstanceOf(Error)
    const apiError = error as ApiError
    expect(apiError.name).toBe('ApiError')
    expect(apiError.status).toBe(0)
    expect(apiError.isNetworkError).toBe(true)
    expect(apiError.message).toContain(base)
  })

  it('ошибка сервера со строковым detail сохраняет текст и статус', async () => {
    respond(404, { detail: 'Растение с id=5 не найдено' })

    const error = await api.getPlant(5).catch((err: unknown) => err)
    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).status).toBe(404)
    expect((error as ApiError).isNetworkError).toBe(false)
    expect((error as ApiError).message).toBe('Растение с id=5 не найдено')
  })

  it('ошибки валидации FastAPI (detail — массив) склеиваются в сообщение', async () => {
    respond(422, {
      detail: [
        { loc: ['body', 'name'], msg: 'Field required' },
        { loc: ['body', 'watering_interval_days'], msg: 'Input should be greater than 0' },
      ],
    })

    await expect(api.createPlant({ name: '', watering_interval_days: 0 })).rejects.toMatchObject({
      status: 422,
      message: 'Field required; Input should be greater than 0',
    })
  })

  it('detail с нестроковыми элементами приводится к строке', async () => {
    respond(422, { detail: ['Просто строка'] })
    await expect(api.listPlants()).rejects.toMatchObject({ message: 'Просто строка' })
  })

  it('ответ без JSON даёт общее сообщение с кодом', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: vi.fn().mockRejectedValue(new SyntaxError('Unexpected token')),
    })
    vi.stubGlobal('fetch', fetchMock)

    await expect(api.listPlants()).rejects.toMatchObject({
      status: 500,
      message: 'Ошибка сервера (код 500)',
    })
  })

  it('detail неизвестного вида игнорируется', async () => {
    respond(400, { detail: { nested: true } })
    await expect(api.listPlants()).rejects.toMatchObject({
      status: 400,
      message: 'Ошибка сервера (код 400)',
    })
  })
})

describe('getErrorMessage', () => {
  it('возвращает текст Error и ApiError', () => {
    expect(getErrorMessage(new Error('Сервер недоступен'))).toBe('Сервер недоступен')
    expect(getErrorMessage(new ApiError(404, 'Не найдено'))).toBe('Не найдено')
  })

  it('для неизвестных значений возвращает общее сообщение', () => {
    expect(getErrorMessage('строка')).toBe('Неизвестная ошибка')
    expect(getErrorMessage(null)).toBe('Неизвестная ошибка')
  })
})
