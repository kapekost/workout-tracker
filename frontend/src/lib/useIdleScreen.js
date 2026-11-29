import { useEffect, useState } from 'react'

export const IDLE_AFTER_MS = 8000

const LISTEN = { capture: true, passive: false }
const WAKE_EVENTS = ['pointerdown', 'pointermove', 'touchstart', 'keydown']
// Only a press is followed by a click that could land on a control underneath.
const PRESS_EVENTS = ['pointerdown', 'touchstart']
const SWALLOW_CLICK_MS = 1000

// The idle clock waits while the user is typing or a dialog is open.
function inputOrModalActive() {
  const el = document.activeElement
  if (el?.matches?.('input, textarea, select, [contenteditable="true"]')) return true
  return document.querySelector('[aria-modal="true"]') !== null
}

// True while the screen should show the idle view. `resting` is the rest
// timer's own signal, passed down from Workout.
export function useIdleScreen({ resting, timeoutMs = IDLE_AFTER_MS }) {
  const [idle, setIdle] = useState(false)

  useEffect(() => {
    if (!resting) { setIdle(false); return }

    let isIdle = false
    let timer = null
    let swallowTimer = null

    const setIdleState = (value) => { isIdle = value; setIdle(value) }

    function schedule() {
      clearTimeout(timer)
      timer = setTimeout(check, timeoutMs)
    }
    function check() {
      if (inputOrModalActive()) schedule()
      else setIdleState(true)
    }

    function stopSwallowing() {
      clearTimeout(swallowTimer)
      window.removeEventListener('click', swallowNextClick, true)
    }
    // The overlay is gone by the time the click from a waking press lands,
    // so that click would reach whatever is underneath. Eat it.
    function swallowNextClick(e) {
      e.stopPropagation()
      e.preventDefault()
      stopSwallowing()
    }

    function onActivity(e) {
      if (!isIdle) { schedule(); return }
      e.stopPropagation()
      e.preventDefault()
      setIdleState(false)
      schedule()
      if (PRESS_EVENTS.includes(e.type)) {
        window.addEventListener('click', swallowNextClick, true)
        swallowTimer = setTimeout(stopSwallowing, SWALLOW_CLICK_MS)
      }
    }

    WAKE_EVENTS.forEach((type) => window.addEventListener(type, onActivity, LISTEN))
    schedule()
    return () => {
      clearTimeout(timer)
      stopSwallowing()
      WAKE_EVENTS.forEach((type) => window.removeEventListener(type, onActivity, true))
    }
  }, [resting, timeoutMs])

  return idle
}
