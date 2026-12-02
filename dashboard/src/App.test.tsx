import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import App from './App'
import { STORAGE_KEY, type KeyValueStore } from './features/storage/storage'
import { todayISO } from './lib/dates'

function memoryStore(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial))
  const store: KeyValueStore = {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value)
    },
  }
  return { store, read: () => JSON.parse(map.get(STORAGE_KEY) ?? 'null') }
}

const card = (name: string) => screen.getByRole('article', { name: `${name} card` })

describe('App', () => {
  it('shows seeded demo metrics on first load', () => {
    render(<App store={memoryStore().store} />)
    expect(screen.getAllByRole('article')).toHaveLength(3)
    expect(card('Sleep')).toBeInTheDocument()
    expect(within(card('Steps')).getByText(/Target 10,000/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Clear demo data' })).toBeInTheDocument()
  })

  it('logs an entry and updates the dashboard, history and storage', async () => {
    const user = userEvent.setup()
    const { store, read } = memoryStore()
    render(<App store={store} />)
    await user.click(screen.getByRole('button', { name: 'Clear demo data' }))
    expect(within(card('Sleep')).getByTestId('latest')).toHaveTextContent('—')

    await user.selectOptions(screen.getByLabelText('Metric'), 'demo-sleep')
    await user.type(screen.getByLabelText('Value'), '7.5')
    await user.click(screen.getByRole('button', { name: 'Save entry' }))

    expect(within(card('Sleep')).getByTestId('latest')).toHaveTextContent('7.5 h')
    expect(within(card('Sleep')).getByTestId('average')).toHaveTextContent('7.5')
    expect(screen.getByRole('status')).toHaveTextContent('Logged 7.5 h for Sleep.')
    expect(screen.getByRole('button', { name: `Delete Sleep entry for ${todayISO()}` })).toBeInTheDocument()
    expect(read().entries).toEqual([expect.objectContaining({ metricId: 'demo-sleep', date: todayISO(), value: 7.5 })])
  })

  it('shows inline errors for invalid input and does not save', async () => {
    const user = userEvent.setup()
    render(<App store={memoryStore().store} />)
    await user.click(screen.getByRole('button', { name: 'Clear demo data' }))

    await user.type(screen.getByLabelText('Value'), 'abc')
    await user.click(screen.getByRole('button', { name: 'Save entry' }))
    expect(screen.getByText('Value must be a number.')).toBeInTheDocument()
    expect(screen.getByLabelText('Value')).toHaveAttribute('aria-invalid', 'true')

    await user.clear(screen.getByLabelText('Value'))
    await user.type(screen.getByLabelText('Value'), '30')
    await user.click(screen.getByRole('button', { name: 'Save entry' }))
    expect(screen.getByText('Value must be between 0 and 24.')).toBeInTheDocument()

    await user.clear(screen.getByLabelText('Date'))
    await user.type(screen.getByLabelText('Date'), '2999-01-01')
    await user.click(screen.getByRole('button', { name: 'Save entry' }))
    expect(screen.getByText('Date cannot be in the future.')).toBeInTheDocument()
    expect(within(card('Sleep')).getByTestId('latest')).toHaveTextContent('—')
  })

  it('deletes an entry from history', async () => {
    const user = userEvent.setup()
    render(<App store={memoryStore().store} />)
    const deleteToday = `Delete Sleep entry for ${todayISO()}`
    const before = screen.getAllByRole('button', { name: /^Delete Sleep entry/ }).length

    await user.click(screen.getByRole('button', { name: deleteToday }))

    expect(screen.getAllByRole('button', { name: /^Delete Sleep entry/ })).toHaveLength(before - 1)
    expect(screen.queryByRole('button', { name: deleteToday })).not.toBeInTheDocument()
  })

  it('adds a new metric that can then be logged', async () => {
    const user = userEvent.setup()
    render(<App store={memoryStore().store} />)

    await user.type(screen.getByLabelText('Name'), 'Water')
    await user.type(screen.getByLabelText('Unit'), 'glasses')
    await user.type(screen.getByLabelText('Daily target (optional)'), '8')
    await user.click(screen.getByRole('button', { name: 'Add metric' }))

    expect(card('Water')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Water history' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Water (glasses)' })).toBeInTheDocument()
  })

  it('rejects a duplicate metric name inline', async () => {
    const user = userEvent.setup()
    render(<App store={memoryStore().store} />)
    await user.type(screen.getByLabelText('Name'), 'sleep')
    await user.click(screen.getByRole('button', { name: 'Add metric' }))
    expect(screen.getByText('A metric with this name already exists.')).toBeInTheDocument()
  })

  it('switches the history panel when a card is selected', async () => {
    const user = userEvent.setup()
    render(<App store={memoryStore().store} />)
    await user.click(within(card('Mood')).getByRole('button', { name: 'View history' }))
    expect(screen.getByRole('region', { name: 'Mood history' })).toBeInTheDocument()
  })

  it('falls back to demo data and warns when saved data is corrupt', () => {
    render(<App store={memoryStore({ [STORAGE_KEY]: '{oops' }).store} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Saved data could not be read')
    expect(screen.getAllByRole('article')).toHaveLength(3)
  })

  it('works in memory and warns when storage is unavailable', async () => {
    const user = userEvent.setup()
    render(<App store={null} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Browser storage is unavailable')
    await user.type(screen.getByLabelText('Value'), '6')
    await user.click(screen.getByRole('button', { name: 'Save entry' }))
    expect(within(card('Sleep')).getByTestId('latest')).toHaveTextContent('6 h')
  })

  it('restores previously saved data', () => {
    const saved = {
      metrics: [{ id: 'w', name: 'Weight', unit: 'kg', min: 20, max: 300 }],
      entries: [{ id: 'e', metricId: 'w', date: todayISO(), value: 72.4 }],
    }
    render(<App store={memoryStore({ [STORAGE_KEY]: JSON.stringify(saved) }).store} />)
    expect(within(card('Weight')).getByTestId('latest')).toHaveTextContent('72.4 kg')
    expect(screen.queryByRole('button', { name: 'Clear demo data' })).not.toBeInTheDocument()
  })
})
