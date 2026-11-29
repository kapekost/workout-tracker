import { describe, it, expect, vi } from 'vitest'
import { readFileSync } from 'fs'
import { resolve } from 'path'
import { render, screen, act } from '@testing-library/react'
import IdleScreen from './IdleScreen'
import { colors } from '../lib/theme'

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16)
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

  it('uses the idle background token and the muted text colour', () => {
    const { container } = render(<IdleScreen {...base} />)
    const root = container.querySelector('.idle-screen')
    expect(root.style.backgroundColor).toBe(hexToRgb(colors.idleBg))
    expect(screen.getByText('1:30').style.color).toBe(hexToRgb(colors.muted))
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
