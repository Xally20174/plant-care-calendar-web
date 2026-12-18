import { useState, type FormEvent } from 'react'
import { getErrorMessage } from '../api/errors'
import type { CustomTaskPayload, Plant } from '../api/types'
import { todayIso } from '../lib/dates'

interface CustomTaskFormProps {
  plants: Plant[]
  onSubmit: (payload: CustomTaskPayload) => Promise<void>
  onDone: () => void
  onCancel: () => void
}

function CustomTaskForm({ plants, onSubmit, onDone, onCancel }: CustomTaskFormProps) {
  const [title, setTitle] = useState('')
  const [dueDate, setDueDate] = useState(() => todayIso())
  const [plantId, setPlantId] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)

    const trimmedTitle = title.trim()
    if (!trimmedTitle) {
      setError('Укажите название задачи')
      return
    }
    if (!dueDate) {
      setError('Укажите дату задачи')
      return
    }

    setSubmitting(true)
    try {
      await onSubmit({
        title: trimmedTitle,
        due_date: dueDate,
        plant_id: plantId === '' ? null : Number(plantId),
      })
      onDone()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form className="custom-task-form" onSubmit={handleSubmit} noValidate>
      <h3>Новая разовая задача</h3>
      <div className="form-grid">
        <div className="field field-wide">
          <label htmlFor="custom-title">Что сделать</label>
          <input
            id="custom-title"
            type="text"
            maxLength={200}
            required
            placeholder="Например, пересадить"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            disabled={submitting}
          />
        </div>
        <div className="field">
          <label htmlFor="custom-due-date">Дата</label>
          <input
            id="custom-due-date"
            type="date"
            required
            value={dueDate}
            onChange={(event) => setDueDate(event.target.value)}
            disabled={submitting}
          />
        </div>
        <div className="field">
          <label htmlFor="custom-plant">Растение</label>
          <select
            id="custom-plant"
            value={plantId}
            onChange={(event) => setPlantId(event.target.value)}
            disabled={submitting}
          >
            <option value="">Без привязки к растению</option>
            {plants.map((plant) => (
              <option key={plant.id} value={plant.id}>
                {plant.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      {error && (
        <p className="error-banner" role="alert">
          {error}
        </p>
      )}
      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Сохранение…' : 'Добавить задачу'}
        </button>
        <button type="button" className="btn" onClick={onCancel} disabled={submitting}>
          Отмена
        </button>
      </div>
    </form>
  )
}

export default CustomTaskForm
