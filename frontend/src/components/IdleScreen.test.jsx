import { describe, it, expect, vi } from 'vitest'
import { readFileSync } from 'fs'
import { resolve } from 'path'
import { render, screen, act } from '@testing-library/react'
import IdleScreen from './IdleScreen'
import { colors, type } from '../lib/theme'

function hexToRgb(hex) {
  let h = hex.slice(1)
  if (h.length === 3) h = [...h].map((c) => c + c).join('') // #fff -> #ffffff
  const n = parseInt(h, 16)
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`
}

const base = { restStartMs: Date.now(), restTargetSec: 90, paused: false, pausedRem: null, flash: false }

describe('IdleScreen', () => {
  it('shows the live rest countdown with formatClock', () => {
    render(<IdleScreen {...base} />)
    expect(screen.getByText('REST')).toBeInTheDocument()
    expect(screen.getByText('1:30')).toBeInTheDocument()
  })

  it('counts down each second', () => {
    vi.useFakeTimers()
    try {
      render(<IdleScreen {...base} />)
      act(() => { vi.advanceTimersByTime(5000) })
      expect(screen.getByText('1:25')).toBeInTheDocument()
    } finally { vi.useRealTimers() }
  })

  it('shows the frozen remaining time while paused', () => {
    render(<IdleScreen {...base} paused={true} pausedRem={45} />)
    expect(screen.getByText('PAUSED')).toBeInTheDocument()
    expect(screen.getByText('0:45')).toBeInTheDocument()
  })

  it('uses the idle background token and the muted text colour for an ordinary rest', () => {
    const { container } = render(<IdleScreen {...base} />)
    const root = container.querySelector('.idle-screen')
    expect(root.style.backgroundColor).toBe(hexToRgb(colors.idleBg))
    expect(screen.getByText('1:30').style.color).toBe(hexToRgb(colors.muted))
  })

  it("the clock matches the live bar's font explicitly, since this overlay sits outside .timer-bar and can't inherit it", () => {
    render(<IdleScreen {...base} />)
    expect(screen.getByText('1:30').style.fontFamily).toContain('JetBrains Mono')
  })

  it("the clock's font-size is set explicitly, so it doesn't inherit .rest-clock's narrow-bar shrink", () => {
    render(<IdleScreen {...base} />)
    expect(screen.getByText('1:30').style.fontSize).toBe(type.size.display)
  })

  it('PAUSED and GO read brighter (colors.text) than an ordinary rest (colors.muted)', () => {
    const { rerender } = render(<IdleScreen {...base} paused={true} pausedRem={45} />)
    expect(screen.getByText('PAUSED').style.color).toBe(hexToRgb(colors.text))
    expect(screen.getByText('0:45').style.color).toBe(hexToRgb(colors.text))

    rerender(<IdleScreen {...base} restStartMs={Date.now() - 91_000} />) // past the 90s target: GO
    expect(screen.getByText('GO').style.color).toBe(hexToRgb(colors.text))
    expect(screen.getByText('0:00').style.color).toBe(hexToRgb(colors.text))
  })

  it('flashes only when the parent says so', () => {
    const { container, rerender } = render(<IdleScreen {...base} />)
    expect(container.querySelector('.idle-screen').classList.contains('flash')).toBe(false)
    rerender(<IdleScreen {...base} flash={true} />)
    expect(container.querySelector('.idle-screen').classList.contains('flash')).toBe(true)
  })

  it('sits above the toast: its z-index in index.css is greater than the toast 100', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/index.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    const zOf = (selector) => {
      const m = css.match(new RegExp(`${selector}\\s*\\{[^}]*z-index:\\s*(\\d+)`))
      if (!m) throw new Error(`no z-index on ${selector}`)
      return Number(m[1])
    }
    expect(zOf('\\.idle-screen')).toBeGreaterThan(zOf('\\.toast'))
    expect(zOf('\\.toast')).toBe(100)
  })
})
