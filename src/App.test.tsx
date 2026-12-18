import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { addDaysIso, todayIso } from './lib/dates'
import { SERVER_URL_STORAGE_KEY } from './lib/serverUrl'
import { createFakeServer, type FakeServer } from './test/fakeServer'
import { makePlant, makeTask } from './test/factories'

const STORAGE_URL = 'http://localhost:8000'

function calendarPanel(): HTMLElement {
  return document.getElementById('panel-calendar')!
}

function plantsPanel(): HTMLElement {
  return document.getElementById('panel-plants')!
}

function startApp(server: FakeServer, savedUrl?: string): FakeServer {
  vi.stubGlobal('fetch', server.fetch)
  if (savedUrl !== undefined) {
    localStorage.setItem(SERVER_URL_STORAGE_KEY, savedUrl)
  }
  render(<App />)
  return server
}

async function connect(user: ReturnType<typeof userEvent.setup>, url = 'localhost:8000') {
  const input = screen.getByLabelText('Адрес сервера')
  await user.clear(input)
  await user.type(input, url)
  await user.click(screen.getByRole('button', { name: 'Подключиться' }))
  await screen.findByRole('tab', { name: 'Календарь' })
}

function requests(server: FakeServer, method: string, path: string) {
  return server.calls.filter(
    (call) => call.method === method && new URL(call.url).pathname === path,
  )
}

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  localStorage.clear()
  vi.unstubAllGlobals()
})

describe('App: подключение к серверу', () => {
  it('показывает экран подключения, если адрес ещё не сохранён', () => {
    const server = startApp(createFakeServer())

    expect(screen.getByRole('heading', { name: 'Подключение к серверу' })).toBeInTheDocument()
    expect(screen.getByLabelText('Адрес сервера')).toHaveValue('http://localhost:8000')
    expect(screen.queryByRole('tab')).not.toBeInTheDocument()
    expect(server.calls).toHaveLength(0)
  })

  it('не открывает рабочую область и не сохраняет адрес, если сервер недоступен', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: 'Подключиться' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Не удалось подключиться к серверу http://localhost:8000',
    )
    expect(screen.queryByRole('tab', { name: 'Календарь' })).not.toBeInTheDocument()
    expect(localStorage.getItem(SERVER_URL_STORAGE_KEY)).toBeNull()
  })

  it('сохраняет нормализованный адрес в localStorage и открывает пустой календарь', async () => {
    const server = startApp(createFakeServer())
    const user = userEvent.setup()

    await connect(user)

    expect(localStorage.getItem(SERVER_URL_STORAGE_KEY)).toBe(STORAGE_URL)
    expect(screen.getByText(STORAGE_URL)).toBeInTheDocument()
    expect(
      await within(calendarPanel()).findByText(/На выбранный период задач нет/),
    ).toBeInTheDocument()

    expect(requests(server, 'GET', '/health')).toHaveLength(1)
    expect(requests(server, 'POST', '/plants')).toHaveLength(0)

    const today = todayIso()
    const calendarCall = requests(server, 'GET', '/calendar')[0]
    const calendarUrl = new URL(calendarCall.url)
    expect(calendarUrl.searchParams.get('start')).toBe(today)
    expect(calendarUrl.searchParams.get('end')).toBe(addDaysIso(today, 6))
  })

  it('при сохранённом адресе сразу открывает рабочую область без проверки /health', async () => {
    const today = todayIso()
    const server = createFakeServer({
      plants: [makePlant({ id: 1, name: 'Монстера', last_watered_on: today })],
      tasks: [
        makeTask({
          id: 1,
          plant_id: 1,
          kind: 'watering',
          title: 'Полить «Монстера»',
          due_date: addDaysIso(today, 3),
        }),
        makeTask({
          id: 2,
          plant_id: 1,
          kind: 'fertilizing',
          title: 'Подкормить «Монстера»',
          due_date: addDaysIso(today, 14),
        }),
      ],
    })
    startApp(server, STORAGE_URL)

    expect(screen.queryByRole('heading', { name: 'Подключение к серверу' })).not.toBeInTheDocument()
    expect(await within(calendarPanel()).findByText('Полить «Монстера»')).toBeInTheDocument()
    expect(within(calendarPanel()).getByText('Полив')).toBeInTheDocument()
    expect(within(calendarPanel()).queryByText('Подкормить «Монстера»')).not.toBeInTheDocument()
    expect(within(calendarPanel()).getByText(/Период:/)).toBeInTheDocument()
    expect(requests(server, 'GET', '/health')).toHaveLength(0)
  })

  it('смена сервера возвращает форму с текущим адресом и сохраняет новый адрес', async () => {
    const server = startApp(createFakeServer())
    const user = userEvent.setup()
    await connect(user)

    await user.click(screen.getByRole('button', { name: 'Сменить сервер' }))
    expect(screen.getByRole('heading', { name: 'Подключение к серверу' })).toBeInTheDocument()
    const input = screen.getByLabelText('Адрес сервера')
    expect(input).toHaveValue(STORAGE_URL)

    await user.clear(input)
    await user.type(input, 'new.example.com/')
    await user.click(screen.getByRole('button', { name: 'Подключиться' }))

    await screen.findByRole('tab', { name: 'Календарь' })
    expect(localStorage.getItem(SERVER_URL_STORAGE_KEY)).toBe('http://new.example.com')
    expect(screen.getByText('http://new.example.com')).toBeInTheDocument()
    expect(server.calls.some((call) => call.url === 'http://new.example.com/health')).toBe(true)
  })
})

describe('App: календарь', () => {
  it('показывает просроченную задачу и отмечает её выполненной', async () => {
    const today = todayIso()
    const server = createFakeServer({
      plants: [
        makePlant({
          id: 1,
          name: 'Монстера',
          watering_interval_days: 3,
          last_watered_on: addDaysIso(today, -5),
        }),
      ],
      tasks: [
        makeTask({
          id: 1,
          plant_id: 1,
          kind: 'watering',
          title: 'Полить «Монстера»',
          due_date: addDaysIso(today, -2),
        }),
      ],
    })
    startApp(server, STORAGE_URL)
    const user = userEvent.setup()

    const row = (await within(calendarPanel()).findByText('Полить «Монстера»')).closest('li')!
    expect(within(row).getByText('Просрочено')).toBeInTheDocument()
    expect(row).toHaveClass('task-overdue')

    await user.click(within(row).getByRole('button', { name: 'Выполнено' }))

    await waitFor(() =>
      expect(within(calendarPanel()).queryByText('Просрочено')).not.toBeInTheDocument(),
    )
    const newRow = within(calendarPanel()).getByText('Полить «Монстера»').closest('li')!
    expect(within(newRow).getByRole('button', { name: 'Выполнено' })).toBeInTheDocument()
    expect(requests(server, 'POST', '/tasks/1/complete')).toHaveLength(1)
    expect(server.plants[0].last_watered_on).toBe(today)
    expect(
      server.tasks.some(
        (task) =>
          task.status === 'pending' &&
          task.plant_id === 1 &&
          task.due_date === addDaysIso(today, 3),
      ),
    ).toBe(true)
  })

  it('после выполнения показывает выполненную задачу и новую по интервалу', async () => {
    const today = todayIso()
    const server = createFakeServer({
      plants: [makePlant({ id: 1, name: 'Монстера', watering_interval_days: 3 })],
      tasks: [
        makeTask({
          id: 1,
          plant_id: 1,
          kind: 'watering',
          title: 'Полить «Монстера»',
          due_date: today,
        }),
      ],
    })
    startApp(server, STORAGE_URL)
    const user = userEvent.setup()

    await user.click(await within(calendarPanel()).findByRole('button', { name: 'Выполнено' }))

    expect(
      await within(calendarPanel()).findByText(/Выполнено \d{2}\.\d{2}\.\d{4}/),
    ).toBeInTheDocument()
    const rows = within(calendarPanel())
      .getAllByText('Полить «Монстера»')
      .map((element) => element.closest('li')!)
    expect(rows).toHaveLength(2)
    expect(rows.filter((row) => row.classList.contains('task-done'))).toHaveLength(1)
    expect(rows.filter((row) => row.querySelector('button'))).toHaveLength(1)
  })

  it('показывает ошибку выполнения задачи и позволяет повторить действие', async () => {
    const today = todayIso()
    const server = createFakeServer({
      plants: [makePlant({ id: 1, name: 'Монстера', watering_interval_days: 3 })],
      tasks: [makeTask({ id: 1, plant_id: 1, title: 'Полить «Монстера»', due_date: today })],
    })
    startApp(server, STORAGE_URL)
    const user = userEvent.setup()

    const button = await within(calendarPanel()).findByRole('button', { name: 'Выполнено' })
    server.failNext({
      method: 'POST',
      path: '/tasks/1/complete',
      status: 409,
      detail: 'Задача с id=1 уже выполнена',
    })
    await user.click(button)

    expect(await within(calendarPanel()).findByRole('alert')).toHaveTextContent(
      'Задача с id=1 уже выполнена',
    )
    expect(within(calendarPanel()).getByRole('button', { name: 'Выполнено' })).toBeEnabled()

    await user.click(within(calendarPanel()).getByRole('button', { name: 'Выполнено' }))
    expect(
      await within(calendarPanel()).findByText(/Выполнено \d{2}\.\d{2}\.\d{4}/),
    ).toBeInTheDocument()
    expect(within(calendarPanel()).queryByRole('alert')).not.toBeInTheDocument()
  })

  it('фильтрует календарь по растению и меняет период', async () => {
    const today = todayIso()
    const server = createFakeServer({
      plants: [
        makePlant({ id: 1, name: 'Монстера' }),
        makePlant({
          id: 2,
          name: 'Кактус',
          watering_interval_days: 10,
          fertilizing_interval_days: null,
        }),
      ],
      tasks: [
        makeTask({
          id: 1,
          plant_id: 1,
          title: 'Полить «Монстера»',
          due_date: addDaysIso(today, 1),
        }),
        makeTask({ id: 2, plant_id: 2, title: 'Полить «Кактус»', due_date: addDaysIso(today, 2) }),
      ],
    })
    startApp(server, STORAGE_URL)
    const user = userEvent.setup()

    await within(calendarPanel()).findByText('Полить «Монстера»')
    expect(within(calendarPanel()).getByText('Полить «Кактус»')).toBeInTheDocument()

    await user.selectOptions(screen.getByLabelText('Фильтр по растению'), '2')
    await waitFor(() =>
      expect(within(calendarPanel()).queryByText('Полить «Монстера»')).not.toBeInTheDocument(),
    )
    expect(within(calendarPanel()).getByText('Полить «Кактус»')).toBeInTheDocument()
    expect(
      new URL(requests(server, 'GET', '/calendar').at(-1)!.url).searchParams.get('plant_id'),
    ).toBe('2')

    await user.selectOptions(screen.getByLabelText('Фильтр по растению'), '')
    await within(calendarPanel()).findByText('Полить «Монстера»')

    fireEvent.change(screen.getByLabelText('По'), {
      target: { value: addDaysIso(today, 1) },
    })
    await waitFor(() =>
      expect(within(calendarPanel()).queryByText('Полить «Кактус»')).not.toBeInTheDocument(),
    )
    expect(within(calendarPanel()).getByText('Полить «Монстера»')).toBeInTheDocument()

    const lastUrl = new URL(requests(server, 'GET', '/calendar').at(-1)!.url)
    expect(lastUrl.searchParams.get('start')).toBe(today)
    expect(lastUrl.searchParams.get('end')).toBe(addDaysIso(today, 1))
  })

  it('сообщает о неполном периоде и не отправляет запрос', async () => {
    const today = todayIso()
    const server = createFakeServer({
      plants: [makePlant({ id: 1 })],
      tasks: [makeTask({ id: 1, plant_id: 1, due_date: today })],
    })
    startApp(server, STORAGE_URL)

    await within(calendarPanel()).findByText('Полить «Монстера»')
    const callsBefore = requests(server, 'GET', '/calendar').length

    fireEvent.change(screen.getByLabelText('По'), { target: { value: '' } })

    expect(await within(calendarPanel()).findByText('Укажите обе даты периода')).toBeInTheDocument()
    expect(requests(server, 'GET', '/calendar')).toHaveLength(callsBefore)
    expect(within(calendarPanel()).queryByText('Полить «Монстера»')).not.toBeInTheDocument()
  })

  it('показывает ошибку загрузки календаря и повторяет запрос', async () => {
    const today = todayIso()
    const server = createFakeServer({
      plants: [makePlant({ id: 1 })],
      tasks: [makeTask({ id: 1, plant_id: 1, due_date: today })],
    })
    server.failNext({
      method: 'GET',
      path: '/calendar',
      status: 500,
      detail: 'Сервер временно недоступен',
    })
    startApp(server, STORAGE_URL)
    const user = userEvent.setup()

    const alert = await within(calendarPanel()).findByRole('alert')
    expect(alert).toHaveTextContent('Сервер временно недоступен')
    expect(within(calendarPanel()).queryByText('Полить «Монстера»')).not.toBeInTheDocument()

    await user.click(within(calendarPanel()).getByRole('button', { name: 'Повторить' }))

    expect(await within(calendarPanel()).findByText('Полить «Монстера»')).toBeInTheDocument()
    expect(within(calendarPanel()).queryByRole('alert')).not.toBeInTheDocument()
  })

  it('добавляет разовую задачу и удаляет её с подтверждением', async () => {
    const server = createFakeServer({
      plants: [makePlant({ id: 1, name: 'Монстера' })],
    })
    startApp(server, STORAGE_URL)
    const user = userEvent.setup()

    await user.click(
      await within(calendarPanel()).findByRole('button', { name: 'Добавить разовую задачу' }),
    )
    expect(screen.getByRole('heading', { name: 'Новая разовая задача' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Добавить задачу' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Укажите название задачи')

    await user.type(screen.getByLabelText('Что сделать'), 'Пересадить')
    await user.selectOptions(screen.getByLabelText('Растение'), 'Монстера')
    await user.click(screen.getByRole('button', { name: 'Добавить задачу' }))

    const row = (await within(calendarPanel()).findByText('Пересадить')).closest('li')!
    expect(within(row).getByText('Разовая')).toBeInTheDocument()
    expect(within(row).getByText('Монстера')).toBeInTheDocument()
    expect(screen.queryByLabelText('Что сделать')).not.toBeInTheDocument()

    const post = requests(server, 'POST', '/tasks')[0]
    expect(post.body).toEqual({
      title: 'Пересадить',
      due_date: todayIso(),
      plant_id: 1,
    })

    await user.click(within(row).getByRole('button', { name: 'Удалить' }))
    expect(within(row).getByText('Удалить задачу?')).toBeInTheDocument()
    await user.click(within(row).getByRole('button', { name: 'Да, удалить' }))

    await waitFor(() =>
      expect(within(calendarPanel()).queryByText('Пересадить')).not.toBeInTheDocument(),
    )
    expect(requests(server, 'DELETE', '/tasks/1')).toHaveLength(1)
    expect(within(calendarPanel()).getByText(/На выбранный период задач нет/)).toBeInTheDocument()
  })
})

describe('App: растения', () => {
  it('добавляет растение через форму с проверками и показывает его задачи в календаре', async () => {
    const server = startApp(createFakeServer())
    const user = userEvent.setup()
    await connect(user)

    await user.click(screen.getByRole('tab', { name: 'Растения' }))
    expect(within(plantsPanel()).getByText(/Растений пока нет/)).toBeInTheDocument()

    await user.click(within(plantsPanel()).getByRole('button', { name: 'Добавить растение' }))
    await user.click(within(plantsPanel()).getByRole('button', { name: 'Добавить растение' }))
    expect(await within(plantsPanel()).findByRole('alert')).toHaveTextContent(
      'Укажите имя растения',
    )

    await user.type(screen.getByLabelText('Имя растения'), 'Монстера')
    await user.type(screen.getByLabelText('Вид или сорт'), 'Monstera')
    await user.type(screen.getByLabelText('Расположение'), 'Гостиная')
    const watering = screen.getByLabelText('Интервал полива, дней')
    await user.clear(watering)
    await user.type(watering, '3')
    await user.type(screen.getByLabelText('Интервал подкормки, дней'), '14')
    await user.type(screen.getByLabelText('Заметки'), 'Поливать тёплой водой')
    await user.click(within(plantsPanel()).getByRole('button', { name: 'Добавить растение' }))

    const card = (await within(plantsPanel()).findByRole('heading', { name: 'Монстера' })).closest(
      'article',
    )!
    expect(within(card).getByText('Monstera · Гостиная')).toBeInTheDocument()
    expect(within(card).getByText('раз в 3 дня')).toBeInTheDocument()
    expect(within(card).getByText('раз в 14 дней')).toBeInTheDocument()
    expect(within(card).getByText('Поливать тёплой водой')).toBeInTheDocument()
    expect(screen.queryByLabelText('Имя растения')).not.toBeInTheDocument()

    const post = requests(server, 'POST', '/plants')[0]
    expect(post.body).toMatchObject({
      name: 'Монстера',
      species: 'Monstera',
      location: 'Гостиная',
      watering_interval_days: 3,
      fertilizing_interval_days: 14,
      notes: 'Поливать тёплой водой',
    })
    expect(post.body).toMatchObject({ last_watered_on: todayIso() })

    await user.click(screen.getByRole('tab', { name: 'Календарь' }))
    const row = (await within(calendarPanel()).findByText('Полить «Монстера»')).closest('li')!
    expect(within(row).getByText('Монстера')).toBeInTheDocument()
    expect(within(row).queryByRole('button', { name: 'Удалить' })).not.toBeInTheDocument()
  })

  it('изменяет и удаляет растение с подтверждением', async () => {
    const server = createFakeServer({
      plants: [
        makePlant({
          id: 1,
          name: 'Кактус',
          species: null,
          location: null,
          watering_interval_days: 14,
          fertilizing_interval_days: null,
          notes: '',
        }),
      ],
    })
    startApp(server, STORAGE_URL)
    const user = userEvent.setup()

    await user.click(screen.getByRole('tab', { name: 'Растения' }))
    const card = (await within(plantsPanel()).findByRole('heading', { name: 'Кактус' })).closest(
      'article',
    )!
    expect(within(card).getByText('не планируется')).toBeInTheDocument()
    expect(within(card).getByText('ещё не проводилась')).toBeInTheDocument()

    await user.click(within(card).getByRole('button', { name: 'Изменить' }))
    expect(screen.getByRole('heading', { name: 'Изменение растения' })).toBeInTheDocument()
    expect(screen.getByLabelText('Имя растения')).toHaveValue('Кактус')

    const name = screen.getByLabelText('Имя растения')
    await user.clear(name)
    await user.type(name, 'Кактус Эхинопсис')
    const watering = screen.getByLabelText('Интервал полива, дней')
    await user.clear(watering)
    await user.type(watering, '10')
    await user.type(screen.getByLabelText('Интервал подкормки, дней'), '30')
    await user.click(within(plantsPanel()).getByRole('button', { name: 'Сохранить' }))

    const updatedCard = (
      await within(plantsPanel()).findByRole('heading', { name: 'Кактус Эхинопсис' })
    ).closest('article')!
    expect(within(updatedCard).getByText('раз в 10 дней')).toBeInTheDocument()
    expect(within(updatedCard).getByText('раз в 30 дней')).toBeInTheDocument()
    expect(server.plants[0]).toMatchObject({
      name: 'Кактус Эхинопсис',
      watering_interval_days: 10,
      fertilizing_interval_days: 30,
    })

    await user.click(within(updatedCard).getByRole('button', { name: 'Удалить' }))
    expect(within(updatedCard).getByText('Удалить растение и все его задачи?')).toBeInTheDocument()
    await user.click(within(updatedCard).getByRole('button', { name: 'Да, удалить' }))

    await waitFor(() =>
      expect(
        within(plantsPanel()).queryByRole('heading', { name: 'Кактус Эхинопсис' }),
      ).not.toBeInTheDocument(),
    )
    expect(within(plantsPanel()).getByText(/Растений пока нет/)).toBeInTheDocument()
    expect(requests(server, 'DELETE', '/plants/1')).toHaveLength(1)
    expect(server.plants).toHaveLength(0)
  })

  it('показывает ошибку загрузки растений и повторяет запрос', async () => {
    const server = createFakeServer({ plants: [makePlant({ id: 1, name: 'Монстера' })] })
    server.failNext({
      method: 'GET',
      path: '/plants',
      status: 500,
      detail: 'Ошибка загрузки растений',
    })
    startApp(server, STORAGE_URL)
    const user = userEvent.setup()

    await user.click(screen.getByRole('tab', { name: 'Растения' }))
    const alert = await within(plantsPanel()).findByRole('alert')
    expect(alert).toHaveTextContent('Ошибка загрузки растений')
    expect(within(plantsPanel()).queryByText('Монстера')).not.toBeInTheDocument()

    await user.click(within(plantsPanel()).getByRole('button', { name: 'Повторить' }))
    expect(
      await within(plantsPanel()).findByRole('heading', { name: 'Монстера' }),
    ).toBeInTheDocument()
    expect(within(plantsPanel()).queryByRole('alert')).not.toBeInTheDocument()
  })

  it('после удаления растения из фильтра календаря сбрасывает фильтр', async () => {
    const today = todayIso()
    const server = createFakeServer({
      plants: [
        makePlant({ id: 1, name: 'Монстера' }),
        makePlant({
          id: 2,
          name: 'Кактус',
          watering_interval_days: 10,
          fertilizing_interval_days: null,
        }),
      ],
      tasks: [
        makeTask({
          id: 1,
          plant_id: 1,
          title: 'Полить «Монстера»',
          due_date: addDaysIso(today, 1),
        }),
        makeTask({ id: 2, plant_id: 2, title: 'Полить «Кактус»', due_date: addDaysIso(today, 2) }),
      ],
    })
    startApp(server, STORAGE_URL)
    const user = userEvent.setup()

    await within(calendarPanel()).findByText('Полить «Кактус»')
    await user.selectOptions(screen.getByLabelText('Фильтр по растению'), '2')
    await waitFor(() =>
      expect(within(calendarPanel()).queryByText('Полить «Монстера»')).not.toBeInTheDocument(),
    )

    await user.click(screen.getByRole('tab', { name: 'Растения' }))
    const card = (await within(plantsPanel()).findByRole('heading', { name: 'Кактус' })).closest(
      'article',
    )!
    await user.click(within(card).getByRole('button', { name: 'Удалить' }))
    await user.click(within(card).getByRole('button', { name: 'Да, удалить' }))
    await waitFor(() =>
      expect(
        within(plantsPanel()).queryByRole('heading', { name: 'Кактус' }),
      ).not.toBeInTheDocument(),
    )

    await user.click(screen.getByRole('tab', { name: 'Календарь' }))
    expect(await within(calendarPanel()).findByText('Полить «Монстера»')).toBeInTheDocument()
    expect(screen.getByLabelText('Фильтр по растению')).toHaveValue('')
    expect(within(calendarPanel()).queryByText('Полить «Кактус»')).not.toBeInTheDocument()
    expect(within(calendarPanel()).queryByRole('alert')).not.toBeInTheDocument()
  })
})
