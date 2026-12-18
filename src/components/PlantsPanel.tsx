import { useState } from 'react'
import { getErrorMessage } from '../api/errors'
import type { Plant, PlantCreatePayload, PlantUpdatePayload } from '../api/types'
import { daysLabel, formatShortDateRu } from '../lib/dates'
import PlantForm, { type PlantFormValues } from './PlantForm'

interface PlantsPanelProps {
  plants: Plant[]
  loading: boolean
  error: string | null
  onRefresh: () => void | Promise<void>
  onCreatePlant: (payload: PlantCreatePayload) => Promise<void>
  onUpdatePlant: (plantId: number, payload: PlantUpdatePayload) => Promise<void>
  onDeletePlant: (plantId: number) => Promise<void>
}

type FormState = { mode: 'create' } | { mode: 'edit'; plant: Plant } | null

function PlantsPanel({
  plants,
  loading,
  error,
  onRefresh,
  onCreatePlant,
  onUpdatePlant,
  onDeletePlant,
}: PlantsPanelProps) {
  const [form, setForm] = useState<FormState>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [busyPlantId, setBusyPlantId] = useState<number | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null)

  async function handleSubmit(values: PlantFormValues) {
    if (form?.mode === 'edit') {
      await onUpdatePlant(form.plant.id, {
        name: values.name,
        species: values.species,
        location: values.location,
        watering_interval_days: values.watering_interval_days,
        fertilizing_interval_days: values.fertilizing_interval_days,
        notes: values.notes,
      })
    } else {
      await onCreatePlant({
        name: values.name,
        species: values.species,
        location: values.location,
        watering_interval_days: values.watering_interval_days,
        fertilizing_interval_days: values.fertilizing_interval_days,
        notes: values.notes,
        last_watered_on: values.last_watered_on,
        last_fertilized_on: values.last_fertilized_on,
      })
    }
    setForm(null)
  }

  async function handleDelete(plantId: number) {
    setActionError(null)
    setBusyPlantId(plantId)
    try {
      await onDeletePlant(plantId)
      setConfirmDeleteId(null)
    } catch (err) {
      setActionError(getErrorMessage(err))
    } finally {
      setBusyPlantId(null)
    }
  }

  return (
    <section className="panel" aria-labelledby="plants-title">
      <div className="panel-head">
        <h2 id="plants-title">Растения</h2>
        {form === null && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setActionError(null)
              setForm({ mode: 'create' })
            }}
          >
            Добавить растение
          </button>
        )}
      </div>

      {form !== null && (
        <div className="card">
          <PlantForm
            key={form.mode === 'edit' ? form.plant.id : 'new'}
            initial={form.mode === 'edit' ? form.plant : undefined}
            onSubmit={handleSubmit}
            onCancel={() => setForm(null)}
          />
        </div>
      )}

      {actionError && (
        <p className="error-banner" role="alert">
          {actionError}
        </p>
      )}

      {error && (
        <div className="error-banner" role="alert">
          <span>{error}</span>
          <button type="button" className="btn btn-small" onClick={() => void onRefresh()}>
            Повторить
          </button>
        </div>
      )}

      {loading && plants.length === 0 && <p className="muted">Загрузка растений…</p>}

      {!loading && !error && plants.length === 0 && form === null && (
        <p className="empty">
          Растений пока нет. Нажмите «Добавить растение», чтобы начать вести коллекцию.
        </p>
      )}

      <div className="plant-grid">
        {plants.map((plant) => (
          <article className="plant-card" key={plant.id}>
            <h3>{plant.name}</h3>
            {(plant.species || plant.location) && (
              <p className="plant-subtitle muted">
                {[plant.species, plant.location].filter(Boolean).join(' · ')}
              </p>
            )}
            <dl className="plant-facts">
              <div>
                <dt>Полив</dt>
                <dd>раз в {daysLabel(plant.watering_interval_days)}</dd>
              </div>
              <div>
                <dt>Подкормка</dt>
                <dd>
                  {plant.fertilizing_interval_days != null
                    ? `раз в ${daysLabel(plant.fertilizing_interval_days)}`
                    : 'не планируется'}
                </dd>
              </div>
              <div>
                <dt>Последний полив</dt>
                <dd>{formatShortDateRu(plant.last_watered_on)}</dd>
              </div>
              <div>
                <dt>Последняя подкормка</dt>
                <dd>
                  {plant.last_fertilized_on
                    ? formatShortDateRu(plant.last_fertilized_on)
                    : 'ещё не проводилась'}
                </dd>
              </div>
            </dl>
            {plant.notes && <p className="plant-notes">{plant.notes}</p>}
            <div className="plant-actions">
              {confirmDeleteId === plant.id ? (
                <>
                  <span className="confirm-text">Удалить растение и все его задачи?</span>
                  <button
                    type="button"
                    className="btn btn-small btn-danger"
                    disabled={busyPlantId === plant.id}
                    onClick={() => void handleDelete(plant.id)}
                  >
                    {busyPlantId === plant.id ? 'Удаление…' : 'Да, удалить'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-small"
                    disabled={busyPlantId === plant.id}
                    onClick={() => setConfirmDeleteId(null)}
                  >
                    Отмена
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="btn btn-small"
                    onClick={() => {
                      setActionError(null)
                      setConfirmDeleteId(null)
                      setForm({ mode: 'edit', plant })
                    }}
                  >
                    Изменить
                  </button>
                  <button
                    type="button"
                    className="btn btn-small btn-danger-outline"
                    onClick={() => {
                      setActionError(null)
                      setConfirmDeleteId(plant.id)
                    }}
                  >
                    Удалить
                  </button>
                </>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

export default PlantsPanel
