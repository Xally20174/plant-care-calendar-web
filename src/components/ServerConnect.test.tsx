import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ServerConnect from './ServerConnect'

function stubHealth(status: number, body: unknown) {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: vi.fn().mockResolvedValue(body),
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('ServerConnect', () => {
  it('подставляет адрес по умолчанию и сообщает нормализованный адрес после проверки /health', async () => {
    const fetchMock = stubHealth(200, { status: 'ok' })
    const onConnected = vi.fn()
    const user = userEvent.setup()
    render(<ServerConnect initialUrl={null} onConnected={onConnected} />)

    const input = screen.getByLabelText('Адрес сервера')
    expect(input).toHaveValue('http://localhost:8000')

    await user.clear(input)
    await user.type(input, 'localhost:8000/')
    await user.click(screen.getByRole('button', { name: 'Подключиться' }))

    await waitFor(() => expect(onConnected).toHaveBeenCalledWith('http://localhost:8000'))
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:8000/health',
      expect.objectContaining({ method: 'GET' }),
    )
  })

  it('подставляет текущий адрес при смене сервера', () => {
    render(<ServerConnect initialUrl="https://example.com/api" onConnected={vi.fn()} />)
    expect(screen.getByLabelText('Адрес сервера')).toHaveValue('https://example.com/api')
  })

  it('показывает ошибку и не отправляет запрос при неподдерживаемой схеме', async () => {
    const fetchMock = stubHealth(200, { status: 'ok' })
    const onConnected = vi.fn()
    const user = userEvent.setup()
    render(<ServerConnect initialUrl={null} onConnected={onConnected} />)

    const input = screen.getByLabelText('Адрес сервера')
    await user.clear(input)
    await user.type(input, 'ftp://example.com')
    await user.click(screen.getByRole('button', { name: 'Подключиться' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Адрес сервера должен начинаться с http:// или https://',
    )
    expect(fetchMock).not.toHaveBeenCalled()
    expect(onConnected).not.toHaveBeenCalled()
  })

  it('требует ввести адрес', async () => {
    const fetchMock = stubHealth(200, { status: 'ok' })
    const user = userEvent.setup()
    render(<ServerConnect initialUrl={null} onConnected={vi.fn()} />)

    await user.clear(screen.getByLabelText('Адрес сервера'))
    await user.click(screen.getByRole('button', { name: 'Подключиться' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Введите адрес сервера')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('показывает сообщение, если сервер недоступен', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    const onConnected = vi.fn()
    const user = userEvent.setup()
    render(<ServerConnect initialUrl={null} onConnected={onConnected} />)

    await user.click(screen.getByRole('button', { name: 'Подключиться' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Не удалось подключиться к серверу http://localhost:8000',
    )
    expect(onConnected).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Подключиться' })).toBeEnabled()
  })

  it('показывает текст ошибки, если /health ответил ошибкой', async () => {
    stubHealth(503, { detail: 'Сервис временно недоступен' })
    const onConnected = vi.fn()
    const user = userEvent.setup()
    render(<ServerConnect initialUrl={null} onConnected={onConnected} />)

    await user.click(screen.getByRole('button', { name: 'Подключиться' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Сервис временно недоступен')
    expect(onConnected).not.toHaveBeenCalled()
  })

  it('показывает состояние проверки, пока сервер отвечает', async () => {
    let resolveFetch: ((value: unknown) => void) | undefined
    const fetchMock = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveFetch = resolve
        }),
    )
    vi.stubGlobal('fetch', fetchMock)
    const onConnected = vi.fn()
    const user = userEvent.setup()
    render(<ServerConnect initialUrl={null} onConnected={onConnected} />)

    await user.click(screen.getByRole('button', { name: 'Подключиться' }))

    expect(screen.getByRole('button', { name: 'Проверка подключения…' })).toBeDisabled()
    expect(screen.getByLabelText('Адрес сервера')).toBeDisabled()

    resolveFetch?.({ ok: true, status: 200, json: async () => ({ status: 'ok' }) })
    await waitFor(() => expect(onConnected).toHaveBeenCalledWith('http://localhost:8000'))
  })
})
