import { useState, type FormEvent } from 'react'
import { CareApiClient } from '../api/client'
import { getErrorMessage } from '../api/errors'
import { DEFAULT_SERVER_URL, normalizeServerUrl } from '../lib/serverUrl'

interface ServerConnectProps {
  initialUrl: string | null
  onConnected: (url: string) => void
}

function ServerConnect({ initialUrl, onConnected }: ServerConnectProps) {
  const [value, setValue] = useState(initialUrl ?? DEFAULT_SERVER_URL)
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)

    let url: string
    try {
      url = normalizeServerUrl(value)
    } catch (err) {
      setError(getErrorMessage(err))
      return
    }

    setChecking(true)
    try {
      await new CareApiClient(url).checkHealth()
      onConnected(url)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setChecking(false)
    }
  }

  return (
    <section className="card connect-card" aria-labelledby="connect-title">
      <h2 id="connect-title">Подключение к серверу</h2>
      <p className="muted">
        Укажите адрес сервера «Календарь ухода за растениями». Адрес сохранится в браузере
        (localStorage) и будет использоваться при следующем открытии приложения.
      </p>
      <form onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="server-url">Адрес сервера</label>
          <input
            id="server-url"
            name="server-url"
            type="text"
            inputMode="url"
            autoComplete="url"
            placeholder={DEFAULT_SERVER_URL}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            disabled={checking}
          />
          <p className="hint">
            Например, <code>localhost:8000</code> или <code>http://localhost:8000</code>. Локальный
            сервер из ЛР6 запускается командой{' '}
            <code>docker run --rm -p 8000:8000 ghcr.io/xally20174/plant-care-calendar:latest</code>.
          </p>
        </div>
        {error && (
          <p className="error-banner" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={checking}>
            {checking ? 'Проверка подключения…' : 'Подключиться'}
          </button>
        </div>
      </form>
    </section>
  )
}

export default ServerConnect
