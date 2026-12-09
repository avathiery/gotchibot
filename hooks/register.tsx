import { atom, read, update } from 'claude-code'
import type {
  BoxProps,
  ElementConstructor,
  EngineInterface,
  Register,
  SessionState,
  TextProps,
  Timer,
} from 'claude-code'

import type { Mood, Pet, Stats } from '../types'
import { ANIM, CELLS, FACE, PETS, SVG } from './art'


const PANE = 'gotchibot'

const pet = atom({ plugin: 'gotchibot', key: 'pet' } as const, 'dino' as Pet)
const mood = atom({ plugin: 'gotchibot', key: 'mood' } as const, 'idle' as Mood)
const detail = atom({ plugin: 'gotchibot', key: 'detail' } as const, '')
const spin = atom({ plugin: 'gotchibot', key: 'spin' } as const, '')
const stats = atom(
  { plugin: 'gotchibot', key: 'stats' } as const,
  { turns: 0, meals: 0, tears: 0 } as Stats,
  { shape: 'stats-2' }, // stats-1 also counted pats
)

const LABEL: Record<Mood, string> = {
  idle: 'Idle',
  thinking: 'Thinking',
  reading: 'Reading',
  building: 'Building',
  digging: 'Digging',
  crying: 'Something broke',
  needs: 'Needs you',
  eating: 'Eating context',
  happy: 'Done',
  sleeping: 'Sleeping',
}

const MOODS = Object.keys(LABEL) as Mood[]

const SUBTITLE: Record<Mood, string> = {
  idle: 'Waiting for you',
  thinking: 'Working out the next step',
  reading: 'Looking through files',
  building: 'Editing code',
  digging: 'Running commands',
  crying: 'A step failed. Claude is on it',
  needs: 'Claude is waiting for your answer',
  eating: 'Compacting the conversation',
  happy: 'Turn finished',
  sleeping: 'Nothing has happened for a while',
}

// The spinner row while a turn runs, "Cat is batting at bugs": a line picked at random from
// the mood's pool and the pet's own when the mood starts, kept until the mood changes
const SPIN: Partial<Record<Mood, string[]>> = {
  thinking: ['mulling it over', 'doing big brain things', 'plotting the next move', 'scratching its head'],
  reading: ['nose deep in the files', 'skimming the scrolls', 'speed-reading'],
  building: ['hammering code', 'tightening bolts', 'stacking bricks'],
  digging: ['digging for answers', 'poking the terminal'],
  crying: ['having a little cry (and fixing it)'],
  eating: ['munching a context cookie'],
}

const SPIN_OWN: Record<Pet, Partial<Record<Mood, string[]>>> = {
  dino: { reading: ['stomping through the files'], digging: ['stomping on bugs'] },
  cat: { digging: ['batting at bugs'], thinking: ['knocking ideas off the table'] },
  raccoon: { reading: ['rummaging through the files'], digging: ['raiding the terminal'] },
  fox: { digging: ['sniffing out the bug'], reading: ['sniffing through the files'] },
  gator: { digging: ['snapping at bugs'], building: ['chomping through the code'] },
}

function spinFor(who: Pet, m: Mood): string {
  const lines = [...(SPIN[m] ?? []), ...(SPIN_OWN[who][m] ?? [])]
  return lines[Math.floor(Math.random() * lines.length)] ?? ''
}

const nameOf = (p: Pet) => PETS.find(one => one.id === p)?.name ?? 'Dino'

function petFrom(text: string): Pet | undefined {
  const word = text.trim().toLowerCase()
  return PETS.find(one => one.id === word || one.name.toLowerCase() === word)?.id
}

const SLEEP_AFTER_MS = 5 * 60 * 1000
const HAPPY_FOR_MS = 8 * 1000

function moodForTool(tool: string): Mood {
  if (/^(Read|Glob|Grep|LS|WebFetch|WebSearch|NotebookRead)$/.test(tool)) return 'reading'
  if (/^(Edit|Write|MultiEdit|NotebookEdit)$/.test(tool)) return 'building'
  if (/^(Bash|PowerShell|BashOutput)$/.test(tool)) return 'digging'
  if (tool.startsWith('mcp__')) return 'reading'
  return 'thinking'
}

function describeTool(tool: string, input: Record<string, unknown>): string {
  const path = input.file_path ?? input.path ?? input.notebook_path
  if (typeof path === 'string') return `${tool} ${path.split(/[\\/]/).pop()}`
  const command = input.command
  if (typeof command === 'string') return `${tool}: ${command.slice(0, 48)}`
  const pattern = input.pattern ?? input.query ?? input.url
  if (typeof pattern === 'string') return `${tool}: ${pattern.slice(0, 48)}`
  return tool
}

type Els = { Box: ElementConstructor<BoxProps>; Text: ElementConstructor<TextProps> }

// Half-block pixel art: each text cell is two pixels stacked, top in the glyph, bottom behind it.
function pixelRows({ Box, Text }: Els, grid: (string | null)[][]) {
  const rows: (string | null)[][][] = []
  for (let i = 0; i < grid.length; i += 2) {
    const top = grid[i] ?? []
    const bottom = grid[i + 1] ?? []
    rows.push(top.map((a, j) => [a, bottom[j] ?? null]))
  }

  return rows.map(row => {
    const runs: { top: string | null; bottom: string | null; n: number }[] = []
    for (const cell of row) {
      const top = cell[0] ?? null
      const bottom = cell[1] ?? null
      const last = runs[runs.length - 1]
      if (last && last.top === top && last.bottom === bottom) last.n += 1
      else runs.push({ top, bottom, n: 1 })
    }

    return (
      <Box flexDirection="row">
        {runs.map(({ top, bottom, n }) => {
          if (!top && !bottom) return <Text>{' '.repeat(n)}</Text>
          if (top === bottom) return <Text color={top!}>{'█'.repeat(n)}</Text>
          if (!bottom) return <Text color={top!}>{'▀'.repeat(n)}</Text>
          if (!top) return <Text color={bottom}>{'▄'.repeat(n)}</Text>
          return (
            <Text color={top} backgroundColor={bottom}>
              {'▀'.repeat(n)}
            </Text>
          )
        })}
      </Box>
    )
  })
}

// One painted box per pixel, a whole character cell each. The desktop app's font does not
// stack half blocks cleanly, but boxes are laid out on the exact cell grid.
function boxRows({ Box }: Els, grid: (string | null)[][]) {
  return grid.map(row => {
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
  })
}

let sleepTimer: Timer | undefined
let settleTimer: Timer | undefined

// The tool Claude last reached for (a permission prompt is about it), and while the session
// waits on the person, what the pet was doing before, to go back to once they answer
let asking = ''
let waiting: { mood: Mood; detail: string } | undefined

function waitingLine(what: SessionState['waitingFor']) {
  switch (what) {
    case 'permission prompt':
      return asking ? `Asking to run ${asking}` : 'Asking for your permission'
    case 'input needed':
      return 'Claude has a question for you'
    case 'goal proposal':
      return 'Claude proposes a goal'
    case 'sandbox request':
      return 'Asking to go past the sandbox'
    case 'worker request':
      return 'A worker is asking for you'
    default:
      return 'Claude is waiting for your answer'
  }
}

async function setMood($: EngineInterface, next: Mood, what = '') {
  sleepTimer?.cancel()
  settleTimer?.cancel()
  if (next !== (await read($, mood)) || !(await read($, spin))) {
    const who = await read($, pet)
    await update($, spin, () => spinFor(who, next))
  }
  await update($, mood, () => next)
  await update($, detail, () => what)

  if (next === 'happy') {
    settleTimer = $.clock.after(HAPPY_FOR_MS, () => void setMood($, 'idle'))
  }
  if (next === 'idle' || next === 'happy' || next === 'crying') {
    sleepTimer = $.clock.after(SLEEP_AFTER_MS, () => void setMood($, 'sleeping'))
  }
}

// A new session brings a pet picked from its id, never the one the last session ended with;
// the same session, resumed, keeps its pet
function petForSession(id: string, last: Pet | undefined): Pet {
  let h = 0
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  const others = PETS.map(one => one.id).filter(one => one !== last)
  return others[h % others.length] ?? 'dino'
}

// The store keeps the pet shown last, so the next session can pick another
async function choosePet($: EngineInterface, next: Pet) {
  await update($, pet, () => next)
  const now = await read($, mood)
  await update($, spin, () => spinFor(next, now)) // a line of its own, not the last pet's
  await $.store.set('pet', next)
}

async function count($: EngineInterface, key: keyof Stats) {
  await update($, stats, s => ({ ...s, [key]: s[key] + 1 }))
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'gotchi',
      description: 'Show the GotchiBot pet in a side pane, or switch pet for this session: /gotchi cat',
      argumentHint: '[dino|cat|raccoon|fox|gator]',
    })
    const id = await $.session.id()
    const last = petFrom(String((await $.store.get('pet')) ?? ''))
    const resumed = last && (await $.store.get('petSession')) === id
    await choosePet($, resumed ? last : petForSession(id, last))
    await $.store.set('petSession', id)
    if (e.surface === 'desktop') {
      void $.ui.open({ id: PANE, title: 'GotchiBot' })
    }
    await setMood($, 'idle')

    return next(e)
  })

  on('command.run', { command: 'gotchi' }, async ($, e) => {
    const asked = e.args.trim()
    const chosen = asked ? petFrom(asked) : undefined
    if (asked && !chosen) {
      return { text: `No pet called "${asked}". Pick one of: ${PETS.map(p => p.id).join(', ')}.` }
    }
    if (chosen) await choosePet($, chosen)
    await $.ui.open({ id: PANE, title: 'GotchiBot' })
    const name = nameOf(await read($, pet))

    return { text: chosen ? `${name} moved in.` : `${name} is in the side pane.` }
  })

  // ---------------------------------------------------------------- what Claude is doing
  on('prompt.submit', async ($, e, next) => {
    await setMood($, 'thinking')

    return next(e)
  }).catch(($, e, next) => next(e))

  on('tool.call', async ($, e, next) => {
    asking = e.tool // fires before the permission check, so a prompt that follows is about it
    if (e.agentId) return next(e) // subagents keep their own pace; the pet follows the main loop

    await setMood($, moodForTool(e.tool), describeTool(e.tool, e as unknown as Record<string, unknown>))
    const ran = await next(e)
    const failed = ran.deny === undefined && 'isError' in ran && ran.isError === true

    if (failed) {
      await count($, 'tears')
      await setMood($, 'crying', `${e.tool} failed`)
    } else {
      await setMood($, 'thinking')
    }

    return ran
  }).catch(($, e, next) => next(e))

  // The pet asks for you only while the session really waits on you. The permission check
  // itself is left alone: in auto mode its ask goes to the classifier, and nobody is asked.
  on('session.state', async ($, e, next) => {
    if (e.status === 'waiting') {
      if (!waiting) waiting = { mood: await read($, mood), detail: await read($, detail) }
      await setMood($, 'needs', waitingLine(e.waitingFor))
    } else if (waiting) {
      // answered: back to what the pet was doing, unless something has moved it on since
      const was = waiting
      waiting = undefined
      asking = ''
      if ((await read($, mood)) === 'needs') {
        await setMood($, e.status === 'busy' ? was.mood : 'idle', e.status === 'busy' ? was.detail : '')
      }
    }

    return next(e)
  }).catch(($, e, next) => next(e))

  on('session.compact', async ($, e, next) => {
    await count($, 'meals')
    await setMood($, 'eating')
    const done = await next(e)
    await setMood($, 'thinking')

    return done
  }).catch(($, e, next) => next(e))

  on('turn.complete', async ($, e, next) => {
    if (e.agentId) return next(e)

    if (e.reason === 'answer') {
      await count($, 'turns')
      await setMood($, 'happy')
    } else if (e.reason === 'aborted') {
      await setMood($, 'idle')
    } else {
      await count($, 'tears')
      await setMood($, 'crying', 'The turn ended with an error')
    }

    return next(e)
  })

  // ---------------------------------------------------------------- drawing
  on('ui.render', { component: 'Spinner' }, async ($, e, next) => {
    const line = SPIN[await read($, mood)] && (await read($, spin))
    const word = line && `${nameOf(await read($, pet))} is ${line}`

    return word ? next({ ...e, props: { ...e.props, word } }) : next(e)
  })

  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    const who = await read($, pet)
    const now = await read($, mood)
    const isTerminal = e.surface === 'terminal'
    const face = isTerminal ? FACE[who][now] : CELLS[who][now]
    // it floats over the transcript, so it needs room
    if (e.props.floatColumns < (face[0]?.length ?? 0) + 2) return next(e)
    const els = $.ui.resolve(e)
    const { Box, Text } = els

    // desktop: a short loop per mood, played by the surface (prompt-face.tsx), in place;
    // a terminal: the still face in half blocks
    if (!isTerminal && 'Client' in els) {
      const { frames, breath } = ANIM[who][now]
      // the face and a row for its hops and dips
      const width = face[0]?.length ?? 0
      const height = face.length + 1
      return (
        <Box width={0}>
          <Box position="absolute" anchor="above" right={1}>
            <els.Client key="face" module="./prompt-face.tsx" props={{ frames, breath }} width={width} height={height} />
          </Box>
        </Box>
      )
    }

    return (
      <Box width={0}>
        <Box position="absolute" anchor="above" right={1} flexDirection="column">
          {isTerminal ? pixelRows({ Box, Text }, face) : boxRows({ Box, Text }, face)}
        </Box>
      </Box>
    )
  })

  // the face beside the prompt reports what went wrong, rather than vanishing without a word
  on('ui.message', async ($, e, next) => {
    const error = (e.data as { faceError?: unknown } | null)?.faceError
    if (typeof error === 'string') {
      $.ui.toast(`GotchiBot face: ${error.slice(0, 200)}`)
      return {}
    }
    return next(e)
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const els = $.ui.resolve(e)
    const { Box, Text, Button } = els
    const now = await read($, mood)
    const who = await read($, pet)
    const name = nameOf(who)
    const what = await read($, detail)
    const s = await read($, stats)

    // Each mood in a frame of its own (isInteractive), all mounted, the current one shown.
    // A frame moves the animated parts smoothly, where an image redraws them on whole pixels
    // each frame; and one frame whose SVG changed would load it as a new page, white meanwhile.
    // A hidden frame keeps its page, so changing mood only shows another, already drawn.
    const art =
      e.surface !== 'terminal' && 'Svg' in els ? (
        <Box>
          {MOODS.map(m => (
            <Box key={m} display={m === now ? 'flex' : 'none'}>
              <els.Svg source={SVG[who][m]} alt={`${name}, ${LABEL[m].toLowerCase()}`} width={200} isInteractive />
            </Box>
          ))}
        </Box>
      ) : (
        <Box flexDirection="column">{pixelRows({ Box, Text }, FACE[who][now])}</Box>
      )

    return (
      <Box flexDirection="column" alignItems="center" gap={1} paddingY={1}>
        {art}
        <Box flexDirection="column" alignItems="center">
          <Text bold size="heading">
            {LABEL[now]}
          </Text>
          <Text dimColor>{what || SUBTITLE[now]}</Text>
        </Box>
        <Box flexDirection="column" width={28}>
          <Box justifyContent="space-between">
            <Text dimColor>Turns finished</Text>
            <Text>{String(s.turns)}</Text>
          </Box>
          <Box justifyContent="space-between">
            <Text dimColor>Context cookies eaten</Text>
            <Text>{String(s.meals)}</Text>
          </Box>
          <Box justifyContent="space-between">
            <Text dimColor>Times it cried</Text>
            <Text>{String(s.tears)}</Text>
          </Box>
        </Box>
        <Box flexDirection="row" gap={1}>
          {PETS.map(one => (
            <Button
              key={`pet-${one.id}`}
              label={one.id === who ? `● ${one.name}` : one.name}
              onPress={() => choosePet($, one.id)}
            />
          ))}
        </Box>
      </Box>
    )
  })
}
