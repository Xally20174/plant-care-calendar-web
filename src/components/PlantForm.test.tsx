import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { todayIso } from '../lib/dates'
import { makePlant } from '../test/factories'
import PlantForm from './PlantForm'

describe('PlantForm', () => {
  it('требует имя растения', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    const user = userEvent.setup()
    render(<PlantForm onSubmit={onSubmit} onCancel={vi.fn()} />)

    await user.click(screen.getByRole('button', { name: 'Добавить растение' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Укажите имя растения')
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('проверяет интервал полива (1…365)', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    const user = userEvent.setup()
    render(<PlantForm onSubmit={onSubmit} onCancel={vi.fn()} />)

    await user.type(screen.getByLabelText('Имя растения'), 'Кактус')
    const watering = screen.getByLabelText('Интервал полива, дней')
    await user.clear(watering)
    await user.type(watering, '0')
    await user.click(screen.getByRole('button', { name: 'Добавить растение' }))

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Интервал полива — целое число от 1 до 365 дней',
    )

    await user.clear(watering)
    await user.type(watering, '366')
    await user.click(screen.getByRole('button', { name: 'Добавить растение' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Интервал полива')
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('проверяет необязательный интервал подкормки', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    const user = userEvent.setup()
    render(<PlantForm onSubmit={onSubmit} onCancel={vi.fn()} />)

    await user.type(screen.getByLabelText('Имя растения'), 'Кактус')
    await user.type(screen.getByLabelText('Интервал подкормки, дней'), '400')
    await user.click(screen.getByRole('button', { name: 'Добавить растение' }))

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Интервал подкормки — целое число от 1 до 365 дней или оставьте поле пустым',
    )
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('отправляет заполненные значения с обрезкой пробелов', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    const user = userEvent.setup()
    render(<PlantForm onSubmit={onSubmit} onCancel={vi.fn()} />)

    await user.type(screen.getByLabelText('Имя растения'), '  Монстера  ')
    await user.type(screen.getByLabelText('Вид или сорт'), '  Monstera  ')
    await user.type(screen.getByLabelText('Расположение'), '   ')
    const watering = screen.getByLabelText('Интервал полива, дней')
    await user.clear(watering)
    await user.type(watering, '3')
    await user.type(screen.getByLabelText('Интервал подкормки, дней'), '14')
    fireEvent.change(screen.getByLabelText('Дата последней подкормки'), {
      target: { value: '2026-12-01' },
    })
    await user.type(screen.getByLabelText('Заметки'), '  Любит яркий свет  ')
    await user.click(screen.getByRole('button', { name: 'Добавить растение' }))

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit).toHaveBeenCalledWith({
      name: 'Монстера',
      species: 'Monstera',
      location: null,
      watering_interval_days: 3,
      fertilizing_interval_days: 14,
      notes: 'Любит яркий свет',
      last_watered_on: todayIso(),
      last_fertilized_on: '2026-12-01',
    })
  })

  it('пустые необязательные поля отправляет как null', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    const user = userEvent.setup()
    render(<PlantForm onSubmit={onSubmit} onCancel={vi.fn()} />)

    await user.type(screen.getByLabelText('Имя растения'), 'Кактус')
    await user.clear(screen.getByLabelText('Дата последнего полива'))
    await user.click(screen.getByRole('button', { name: 'Добавить растение' }))

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit).toHaveBeenCalledWith({
      name: 'Кактус',
      species: null,
      location: null,
      watering_interval_days: 7,
      fertilizing_interval_days: null,
      notes: '',
      last_watered_on: null,
      last_fertilized_on: null,
    })
  })

  it('в режиме редактирования заполняет поля и не показывает даты последних процедур', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    const user = userEvent.setup()
    const plant = makePlant({
      id: 5,
      name: 'Монстера',
      species: 'Monstera',
      location: 'Гостиная',
      watering_interval_days: 3,
      fertilizing_interval_days: 14,
      notes: 'Заметка',
    })
    render(<PlantForm initial={plant} onSubmit={onSubmit} onCancel={vi.fn()} />)

    expect(screen.getByRole('heading', { name: 'Изменение растения' })).toBeInTheDocument()
    expect(screen.getByLabelText('Имя растения')).toHaveValue('Монстера')
    expect(screen.getByLabelText('Интервал полива, дней')).toHaveValue(3)
    expect(screen.getByLabelText('Интервал подкормки, дней')).toHaveValue(14)
    expect(screen.queryByLabelText('Дата последнего полива')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Дата последней подкормки')).not.toBeInTheDocument()

    const watering = screen.getByLabelText('Интервал полива, дней')
    await user.clear(watering)
    await user.type(watering, '5')
    await user.clear(screen.getByLabelText('Интервал подкормки, дней'))
    await user.click(screen.getByRole('button', { name: 'Сохранить' }))

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Монстера',
        species: 'Monstera',
        location: 'Гостиная',
        watering_interval_days: 5,
        fertilizing_interval_days: null,
        notes: 'Заметка',
      }),
    )
  })

  it('показывает ошибку, если сервер отклонил сохранение', async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error('Сервер недоступен'))
    const user = userEvent.setup()
    render(<PlantForm onSubmit={onSubmit} onCancel={vi.fn()} />)

    await user.type(screen.getByLabelText('Имя растения'), 'Кактус')
    await user.click(screen.getByRole('button', { name: 'Добавить растение' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Сервер недоступен')
    expect(screen.getByRole('button', { name: 'Добавить растение' })).toBeEnabled()
  })

  it('вызывает onCancel по кнопке «Отмена»', async () => {
    const onCancel = vi.fn()
    const user = userEvent.setup()
    render(<PlantForm onSubmit={vi.fn()} onCancel={onCancel} />)

    await user.click(screen.getByRole('button', { name: 'Отмена' }))
    expect(onCancel).toHaveBeenCalledTimes(1)
  })
})
