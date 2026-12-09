import type { ClientModule } from 'claude-code'

// The face beside the prompt in the desktop app, as a short loop: it runs on the surface's own
// clock, so the hooks module draws it once per mood and nothing else redraws while it plays.
// It stays put, just above the prompt on the right; only the face itself moves.

export type FaceProps = {
  /** The mood's loop: CELLS grids (a colour per cell, null is transparent), each moved dy rows
   *  down for ms; frame 0 is the still face. */
  frames: { cells: (string | null)[][]; dy: number; ms: number }[]
  /** A slow bob over the loop: [rows, period ms]; [0, 0] for none. */
  breath: [number, number]
}

type FaceState = { frame: number; dy: number }

const TICK_MS = 80
// room around the face for its hops and dips: half a row above and below
const PAD = 0.5

function at(props: FaceProps, t: number) {
  const total = props.frames.reduce((n, f) => n + f.ms, 0) || 1
  let left = t % total
  let frame = 0
  while (frame < props.frames.length - 1 && left >= (props.frames[frame]?.ms ?? 0)) {
    left -= props.frames[frame]?.ms ?? 0
    frame += 1
  }
  const [amp, period] = props.breath
  const bob = period ? (amp * (1 - Math.cos((2 * Math.PI * t) / period))) / 2 : 0
  // steps of a twentieth of a row: no redraw for a change too small to show
  const dy = Math.round(((props.frames[frame]?.dy ?? 0) + bob) * 20) / 20

  return { frame, dy }
}

// each instance's latest props, for its timer, which was started with the first ones
const latest = new WeakMap<object, FaceProps>()

const PromptFace: ClientModule<FaceProps, FaceState> = (props, surface) => {
  const { Box } = surface.elements
  try {
    latest.set(surface, props)
    if (surface.state === undefined) {
      surface.setState({ frame: 0, dy: 0 })
      let t = 0
      surface.every(TICK_MS, () => {
        try {
          const was = surface.state
          // it rests with nobody looking, or for someone who asked for less motion
          if (!was || !surface.isWindowFocused || surface.isMotionReduced) return
          t += TICK_MS
          const next = at(latest.get(surface) ?? props, t)
          if (next.frame !== was.frame || next.dy !== was.dy) surface.setState(next)
        } catch (err) {
          surface.post({ faceError: `tick: ${String(err)}` })
        }
      })
    }
    const still = surface.isMotionReduced
    const state = surface.state ?? { frame: 0, dy: 0 }
    const frame = props.frames[still ? 0 : Math.min(state.frame, props.frames.length - 1)] ?? props.frames[0]
    const cells = frame?.cells ?? []
    const top = PAD + (still ? 0 : state.dy)

    return (
      <Box width="100%" height="100%">
        <Box position="absolute" top={top} left={0} flexDirection="column">
          {cells.map(row => {
            const runs: { color: string | null; n: number }[] = []
            for (const cell of row) {
              const last = runs[runs.length - 1]
              if (last && last.color === cell) last.n += 1
              else runs.push({ color: cell, n: 1 })
            }
            return (
              <Box flexDirection="row" height={1}>
                {runs.map(({ color, n }) =>
                  color ? <Box width={n} height={1} backgroundColor={color} /> : <Box width={n} height={1} />,
                )}
              </Box>
            )
          })}
        </Box>
      </Box>
    )
  } catch (err) {
    surface.post({ faceError: `draw: ${String(err)}` })
    return <Box />
  }
}

export default PromptFace
