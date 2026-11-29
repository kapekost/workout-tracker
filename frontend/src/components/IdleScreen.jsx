import { useEffect, useState } from 'react'
import { remainingSeconds, formatClock } from '../lib/timer'
import { colors, type, font } from '../lib/theme'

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
  // The live bar color-codes REST/PAUSED/GO (muted/text/accent); full accent
  // green would be a bright flash against true black, so this borrows only
  // the dimmer half of that same distinction.
  const awake = label !== 'REST'

  return (
    <div className={`idle-screen${flash ? ' flash' : ''}`} style={{ background: colors.idleBg }}>
      <div className="rest-label" style={{ color: awake ? colors.text : colors.muted }}>{label}</div>
      {/* fontFamily matches the live bar's own JetBrains Mono -- inherited
          there from .timer-bar (index.css), which this fixed-position overlay
          sits outside of and so needs it explicitly, not inherited by luck.
          fontSize overrides .rest-clock's narrow-bar media queries, a
          constraint that doesn't apply to a screen with nothing else on it;
          type.size.display is that class's own base (non-shrunk) value. */}
      <div className="rest-clock" style={{ color: awake ? colors.text : colors.muted, fontFamily: font.mono, fontSize: type.size.display }}>{formatClock(rem)}</div>
    </div>
  )
}
