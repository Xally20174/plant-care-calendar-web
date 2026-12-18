import { useState, type FormEvent } from 'react'
import { getErrorMessage } from '../api/errors'
import type { Plant } from '../api/types'
import { parseIntervalDays } from '../lib/calendar'
import { todayIso } from '../lib/dates'

export interface PlantFormValues {
  name: string
  species: string | null
  location: string | null
  watering_interval_days: number
  fertilizing_interval_days: number | null
  notes: string
  last_watered_on: string | null
  last_fertilized_on: string | null
}

interface PlantFormProps {
  initial?: Plant
  onSubmit: (values: PlantFormValues) => Promise<void>
  onCancel: () => void
}

function PlantForm({ initial, onSubmit, onCancel }: PlantFormProps) {
  const isEdit = initial !== undefined
  const [name, setName] = useState(initial?.name ?? '')
  const [species, setSpecies] = useState(initial?.species ?? '')
  const [location, setLocation] = useState(initial?.location ?? '')
  const [watering, setWatering] = useState(initial ? String(initial.watering_interval_days) : '7')
  const [fertilizing, setFertilizing] = useState(
    initial?.fertilizing_interval_days != null ? String(initial.fertilizing_interval_days) : '',
  )
  const [lastWatered, setLastWatered] = useState(initial?.last_watered_on ?? todayIso())
  const [lastFertilized, setLastFertilized] = useState(initial?.last_fertilized_on ?? '')
  const [notes, setNotes] = useState(initial?.notes ?? '')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)

    const trimmedName = name.trim()
    if (!trimmedName) {
      setError('Укажите имя растения')
      return
    }

    const wateringDays = parseIntervalDays(watering)
    if (wateringDays === null) {
      setError('Интервал полива — целое число от 1 до 365 дней')
      return
    }

    let fertilizingDays: number | null = null
    if (fertilizing.trim() !== '') {
      fertilizingDays = parseIntervalDays(fertilizing)
      if (fertilizingDays === null) {
        setError('Интервал подкормки — целое число от 1 до 365 дней или оставьте поле пустым')
        return
      }
    }

    setSubmitting(true)
    try {
      await onSubmit({
        name: trimmedName,
        species: species.trim() || null,
        location: location.trim() || null,
        watering_interval_days: wateringDays,
        fertilizing_interval_days: fertilizingDays,
        notes: notes.trim(),
        last_watered_on: lastWatered || null,
        last_fertilized_on: lastFertilized || null,
      })
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form className="plant-form" onSubmit={handleSubmit} noValidate>
      <h3>{isEdit ? 'Изменение растения' : 'Новое растение'}</h3>
      <div className="form-grid">
        <div className="field field-wide">
          <label htmlFor="plant-name">Имя растения</label>
          <input
            id="plant-name"
            type="text"
            maxLength={100}
            required
            placeholder="Например, Монстера у окна"
            value={name}
            onChange={(event) => setName(event.target.value)}
            disabled={submitting}
          />
        </div>
        <div className="field">
          <label htmlFor="plant-species">Вид или сорт</label>
          <input
            id="plant-species"
            type="text"
            maxLength={100}
            placeholder="Например, монстера"
            value={species}
            onChange={(event) => setSpecies(event.target.value)}
            disabled={submitting}
          />
        </div>
        <div className="field">
          <label htmlFor="plant-location">Расположение</label>
          <input
            id="plant-location"
            type="text"
            maxLength={100}
            placeholder="Например, гостиная"
            value={location}
            onChange={(event) => setLocation(event.target.value)}
            disabled={submitting}
          />
        </div>
        <div className="field">
          <label htmlFor="plant-watering">Интервал полива, дней</label>
          <input
            id="plant-watering"
            type="number"
            min={1}
            max={365}
            step={1}
            required
            value={watering}
            onChange={(event) => setWatering(event.target.value)}
            disabled={submitting}
          />
        </div>
        <div className="field">
          <label htmlFor="plant-fertilizing">Интервал подкормки, дней</label>
          <input
            id="plant-fertilizing"
            type="number"
            min={1}
            max={365}
            step={1}
            placeholder="Необязательно"
            value={fertilizing}
            onChange={(event) => setFertilizing(event.target.value)}
            disabled={submitting}
          />
          <p className="hint">Оставьте пустым, если подкормка не планируется.</p>
        </div>
        {!isEdit && (
          <>
            <div className="field">
              <label htmlFor="plant-last-watered">Дата последнего полива</label>
              <input
                id="plant-last-watered"
                type="date"
                value={lastWatered}
                onChange={(event) => setLastWatered(event.target.value)}
                disabled={submitting}
              />
              <p className="hint">Если не указать — будет взята сегодняшняя дата.</p>
            </div>
            <div className="field">
              <label htmlFor="plant-last-fertilized">Дата последней подкормки</label>
              <input
                id="plant-last-fertilized"
                type="date"
                value={lastFertilized}
                onChange={(event) => setLastFertilized(event.target.value)}
                disabled={submitting}
              />
              <p className="hint">Если не указать, а подкормка включена — сегодняшняя дата.</p>
            </div>
          </>
        )}
        <div className="field field-wide">
          <label htmlFor="plant-notes">Заметки</label>
          <textarea
            id="plant-notes"
            rows={2}
            maxLength={1000}
            placeholder="Особенности ухода, любимое место и т. п."
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            disabled={submitting}
          />
        </div>
      </div>
      {isEdit && (
        <p className="hint">
          Даты последнего полива и подкормки обновляются автоматически при отметке задач
          выполненными.
        </p>
      )}
      {error && (
        <p className="error-banner" role="alert">
          {error}
        </p>
      )}
      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Сохранение…' : isEdit ? 'Сохранить' : 'Добавить растение'}
        </button>
        <button type="button" className="btn" onClick={onCancel} disabled={submitting}>
          Отмена
        </button>
      </div>
    </form>
  )
}

export default PlantForm
