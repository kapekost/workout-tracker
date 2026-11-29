import { renderHook, act, fireEvent } from '@testing-library/react'
import { useIdleScreen, IDLE_AFTER_MS } from './useIdleScreen'

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers(); document.body.innerHTML = '' })

const advance = (ms) => act(() => { vi.advanceTimersByTime(ms) })

describe('useIdleScreen', () => {
  it('goes idle once the threshold passes while resting', () => {
    const { result } = renderHook(() => useIdleScreen({ resting: true }))
    expect(result.current).toBe(false)
    advance(IDLE_AFTER_MS - 1)
    expect(result.current).toBe(false)
    advance(1)
    expect(result.current).toBe(true)
  })

  it('does not go idle during active, non-resting workout time, even past the threshold', () => {
    const { result, rerender } = renderHook(({ resting }) => useIdleScreen({ resting }), { initialProps: { resting: true } })
    rerender({ resting: false }) // rest skipped: back to active work
    advance(IDLE_AFTER_MS * 3)
    expect(result.current).toBe(false)
  })

  it('never goes idle when no rest has started (no workout running)', () => {
    const { result } = renderHook(() => useIdleScreen({ resting: false }))
    advance(IDLE_AFTER_MS * 3)
    expect(result.current).toBe(false)
  })

  it('stays awake while an input has focus, and goes idle after it blurs', () => {
    const input = document.createElement('input')
    document.body.appendChild(input)
    const { result } = renderHook(() => useIdleScreen({ resting: true }))
    act(() => input.focus())
    advance(IDLE_AFTER_MS * 3)
    expect(result.current).toBe(false)
    act(() => input.blur())
    advance(IDLE_AFTER_MS)
    expect(result.current).toBe(true)
  })

  it('stays awake while a textarea has focus', () => {
    const area = document.createElement('textarea')
    document.body.appendChild(area)
    const { result } = renderHook(() => useIdleScreen({ resting: true }))
    act(() => area.focus())
    advance(IDLE_AFTER_MS * 2)
    expect(result.current).toBe(false)
  })

  it('stays awake while a modal dialog is open', () => {
    const dialog = document.createElement('div')
    dialog.setAttribute('aria-modal', 'true')
    document.body.appendChild(dialog)
    const { result } = renderHook(() => useIdleScreen({ resting: true }))
    advance(IDLE_AFTER_MS * 2)
    expect(result.current).toBe(false)
  })

  it.each([
    ['pointerdown', 'pointerDown'],
    ['touchstart', 'touchStart'],
    ['keydown', 'keyDown'],
  ])('a %s while idle restores the normal view immediately', (_type, method) => {
    const { result } = renderHook(() => useIdleScreen({ resting: true }))
    advance(IDLE_AFTER_MS)
    expect(result.current).toBe(true)
    act(() => { fireEvent[method](document.body) })
    expect(result.current).toBe(false)
  })

  it('after a restore, idles again only after another full threshold with no activity', () => {
    const { result } = renderHook(() => useIdleScreen({ resting: true }))
    advance(IDLE_AFTER_MS)
    act(() => { fireEvent.pointerDown(document.body) })
    advance(IDLE_AFTER_MS - 1)
    expect(result.current).toBe(false)
    advance(1)
    expect(result.current).toBe(true)
  })

  it('activity while awake pushes the idle time back', () => {
    const { result } = renderHook(() => useIdleScreen({ resting: true }))
    advance(IDLE_AFTER_MS - 1000)
    act(() => { fireEvent.pointerMove(document.body) })
    advance(IDLE_AFTER_MS - 1)
    expect(result.current).toBe(false)
    advance(1)
    expect(result.current).toBe(true)
  })

  it('the restoring tap is consumed: the underlying control does not fire, and the next tap does', () => {
    const skip = document.createElement('button')
    const onSkip = vi.fn()
    const onDown = vi.fn()
    skip.addEventListener('click', onSkip)
    skip.addEventListener('pointerdown', onDown)
    document.body.appendChild(skip)
    renderHook(() => useIdleScreen({ resting: true }))
    advance(IDLE_AFTER_MS)

    fireEvent.pointerDown(skip) // the waking tap
    fireEvent.click(skip)
    expect(onDown).not.toHaveBeenCalled()
    expect(onSkip).not.toHaveBeenCalled()

    fireEvent.click(skip) // a later, deliberate tap goes through
    expect(onSkip).toHaveBeenCalledTimes(1)
  })

  it('removes its timers and listeners on unmount', () => {
    const { unmount } = renderHook(() => useIdleScreen({ resting: true }))
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})
