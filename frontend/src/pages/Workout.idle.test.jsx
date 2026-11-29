import { render, screen, fireEvent, act } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import Workout from './Workout'
import { PLAN, CYCLE } from '../data/workoutPlan'
import { IDLE_AFTER_MS } from '../lib/useIdleScreen'

vi.mock('../api', () => ({
  api: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), put: vi.fn(), delete: vi.fn() },
}))
vi.mock('../lib/analytics', () => ({ track: vi.fn() }))
vi.mock('../lib/planContext', () => ({ usePlan: () => ({ plan: PLAN, cycle: CYCLE, ready: true }) }))
vi.mock('../lib/sound', () => ({ playBeep: vi.fn(), unlockAudio: vi.fn() }))
import { api } from '../api'

// Records the real hook's `held` so a test can read the wake lock state
// directly, not through the SCREEN ON pill that the idle view covers.
const wake = vi.hoisted(() => ({ held: false }))
vi.mock('../lib/useWakeLock', async (importOriginal) => {
  const real = await importOriginal()
  return {
    useWakeLock: (active) => {
      const result = real.useWakeLock(active)
      wake.held = result.held
      return result
    },
  }
})

const ex1 = PLAN.upper_a.exercises[0]
const overlay = () => document.querySelector('.idle-screen')

// Fake timers go on before the page mounts: every timer the page creates
// (the rest clock included) then runs on the same clock as the idle check.
// Promises still resolve normally, so the page's fetches are flushed by hand.
async function flush() {
  for (let i = 0; i < 10; i++) await act(async () => {})
}

function mockSession() {
  api.get.mockImplementation(async (path) => {
    if (path === '/sessions/1') {
      return {
        id: 1, workout_day: 'upper_a', date: '2026-07-09', completed: 0,
        created_at: '2026-07-09 10:00:00', ended_at: null, sets: [],
      }
    }
    if (path === '/notes') return {}
    if (path === '/progress') return []
    if (path === '/personal-bests') return []
    if (path.startsWith('/exercises/')) return null
    if (path === '/sessions/1/prs') return []
    throw new Error(`unmocked GET ${path}`)
  })
  api.post.mockImplementation(async (path, body) => ({ id: 99, ...body }))
}

async function loadWorkout() {
  vi.useFakeTimers()
  render(
    <MemoryRouter initialEntries={['/workout/1']}>
      <Routes>
        <Route path="/workout/:sessionId" element={<Workout />} />
        <Route path="/" element={<div>home</div>} />
      </Routes>
    </MemoryRouter>
  )
  await flush()
  expect(screen.getByText(ex1.name)).toBeInTheDocument()
}

async function logSetAndStartRest() {
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: /log set/i })) })
  await flush()
  expect(screen.getByText('REST')).toBeInTheDocument()
}

beforeEach(() => {
  vi.clearAllMocks()
  // A running rest is persisted per session, so one test's rest would leak into the next.
  localStorage.clear()
  Element.prototype.scrollIntoView = vi.fn()
  mockSession()
  Object.defineProperty(navigator, 'wakeLock', {
    value: { request: vi.fn(async () => ({ addEventListener() {}, release: async () => {} })) },
    configurable: true,
  })
})

afterEach(() => {
  vi.useRealTimers()
  delete navigator.wakeLock
})

describe('Workout idle screen while resting', () => {
  it('goes near-black after the idle threshold once a rest has started', async () => {
    await loadWorkout()
    await logSetAndStartRest()

    act(() => { vi.advanceTimersByTime(IDLE_AFTER_MS - 1000) })
    expect(overlay()).toBeNull()
    act(() => { vi.advanceTimersByTime(1000) })
    expect(overlay()).not.toBeNull()
    expect(overlay()).toHaveTextContent('1:22')
  })

  it('does not go idle during active work after the rest was skipped, even past the threshold', async () => {
    await loadWorkout()
    await logSetAndStartRest()
    fireEvent.click(screen.getByLabelText('skip rest'))
    expect(screen.getByText('READY')).toBeInTheDocument()

    act(() => { vi.advanceTimersByTime(IDLE_AFTER_MS * 3) })
    expect(overlay()).toBeNull()
  })

  it('never goes idle when no rest has started', async () => {
    await loadWorkout()
    act(() => { vi.advanceTimersByTime(IDLE_AFTER_MS * 3) })
    expect(overlay()).toBeNull()
  })

  it('stays awake while a number input has focus', async () => {
    await loadWorkout()
    await logSetAndStartRest()
    const input = document.querySelector('input[type="number"]')
    act(() => { input.focus() })
    act(() => { vi.advanceTimersByTime(IDLE_AFTER_MS * 3) })
    expect(overlay()).toBeNull()

    act(() => { input.blur() })
    act(() => { vi.advanceTimersByTime(IDLE_AFTER_MS) })
    expect(overlay()).not.toBeNull()
  })

  it('a tap while idle restores the normal view at once', async () => {
    await loadWorkout()
    await logSetAndStartRest()
    act(() => { vi.advanceTimersByTime(IDLE_AFTER_MS) })
    expect(overlay()).not.toBeNull()

    fireEvent.pointerDown(overlay())
    expect(overlay()).toBeNull()
    expect(screen.getByText('REST')).toBeInTheDocument()
  })

  it('the restoring tap does not also press Skip underneath', async () => {
    await loadWorkout()
    await logSetAndStartRest()
    act(() => { vi.advanceTimersByTime(IDLE_AFTER_MS) })

    fireEvent.pointerDown(overlay())
    fireEvent.click(screen.getByLabelText('skip rest'))
    expect(screen.getByText('REST')).toBeInTheDocument()
    expect(screen.queryByText('READY')).not.toBeInTheDocument()
  })

  it('the wake lock stays held while the idle view is showing', async () => {
    await loadWorkout()
    await flush()
    expect(wake.held).toBe(true)
    await logSetAndStartRest()
    act(() => { vi.advanceTimersByTime(IDLE_AFTER_MS) })
    expect(overlay()).not.toBeNull()
    expect(wake.held).toBe(true)
  })

  it('a rest that ends while idle flashes the idle view, not only the hidden bar', async () => {
    await loadWorkout()
    await logSetAndStartRest()
    act(() => { vi.advanceTimersByTime(IDLE_AFTER_MS) })
    act(() => { vi.advanceTimersByTime(90_000 - IDLE_AFTER_MS) })
    expect(overlay()).toHaveTextContent('GO')
    expect(overlay()).toHaveClass('flash')
  })
})
