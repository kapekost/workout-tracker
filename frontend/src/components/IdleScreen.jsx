import { useEffect, useState } from 'react'
import { remainingSeconds, formatClock } from '../lib/timer'
import { colors, font } from '../lib/theme'

// Shown over the Workout screen while a rest runs and nothing has been
// touched for a while. Only the rest clock is lit; the rest of the page sits
// underneath, and the first tap wakes it (see useIdleScreen).
export default function IdleScreen({ restStartMs, restTargetSec, paused, pausedRem, flash }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  const rem = paused ? (pausedRem ?? 0) : (restStartMs != null ? remainingSeconds(restStartMs, restTargetSec, now) : 0)
  const label = paused ? 'PAUSED' : rem === 0 ? 'GO' : 'REST'

  return (
    <div className={`idle-screen${flash ? ' flash' : ''}`} style={{ background: colors.idleBg }}>
      <div className="rest-label" style={{ color: colors.muted }}>{label}</div>
      <div className="rest-clock" style={{ color: colors.muted, fontFamily: font.mono }}>{formatClock(rem)}</div>
    </div>
  )
}
