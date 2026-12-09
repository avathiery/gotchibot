import type { CommandRunInput, On } from 'claude-code'
import { expect, test } from 'claude-code/testing'


const pane = (surface: 'desktop' | 'terminal') =>
  ({
    plugin: 'gotchibot',
    component: 'Pane',
    requestId: 'gotchibot',
    surface,
    props: {
      title: 'GotchiBot',
      isFocused: false,
      bodyColumns: 40,
      placement: 'dock',
      scroll: { offset: 0, bodyRows: 30 },
      view: {},
    },
  }) as const

// The spinner's thinking lines, shared and each pet's own
const THINKING = ['mulling it over', 'doing big brain things', 'plotting the next move', 'scratching its head']
const thinks = (name: string, own: string[] = []) => new RegExp(`^${name} is (${[...THINKING, ...own].join('|')})$`)

// A typed /gotchi run: the engine stamps origin and presentation itself
const gotchi = (args: string) => ({ command: 'gotchi', args }) as unknown as CommandRunInput

// what the mod said in toasts: the face beside the prompt reports its errors there
const toasts: string[] = []

function engine(on: On, isError: boolean) {
  on('session.id', () => ({ value: 'session-3' })) // an id whose pet, with none before it, is the dino
  on('ui.toast', (_, e) => {
    toasts.push(JSON.stringify(e))
    return { value: undefined }
  })
  on('command.register', () => ({ value: { command: 'gotchi' } }))
  on('store.get', () => ({ value: undefined }))
  on('store.set', () => ({ value: undefined }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('tool.call', () => (isError ? { isError: true, result: 'boom' } : { result: {} }))
}

test('the pane starts idle, with the SVG pet on desktop and pixels on the terminal', async ($, on) => {
  engine(on, false)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const desktop = await $.ui.mount(pane('desktop'))
  expect((await desktop.find({ type: 'Text', text: /^Idle$/ }))?.text).toBe('Idle')
  // a frame per mood, all mounted, only the current one shown: changing mood reloads nothing
  const drawn = JSON.stringify(await desktop.drawn())
  expect(drawn.match(/"Svg"/g)?.length).toBe(10)
  expect(drawn.match(/"display":"none"/g)?.length).toBe(9)
  await desktop.unmount()

  const terminal = await $.ui.mount(pane('terminal'))
  expect((await terminal.find({ type: 'Text', text: /^Idle$/ }))?.text).toBe('Idle')
  expect(await terminal.find({ type: 'Text', text: /▀|▄|█/ })).toBeTruthy()
  await terminal.unmount()
})

test('a failed command makes the dino cry and counts the tears', async ($, on) => {
  engine(on, true)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.tool.call({ tool: 'Bash', command: 'npm run build' })

  const ui = await $.ui.mount(pane('desktop'))
  expect((await ui.find({ type: 'Text', text: /Something broke/ }))?.text).toBe('Something broke')
  expect((await ui.find({ type: 'Text', text: /Bash failed/ }))?.text).toBe('Bash failed')
  await ui.unmount()
})

test('a finished command goes back to thinking, and the spinner names the dino', async ($, on) => {
  engine(on, false)
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    const props = e.props as { word?: string }

    return <Text>{props.word ?? 'engine'}</Text>
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.tool.call({ tool: 'Read', file_path: '/a/b.ts' })

  const spinner = await $.ui.mount({
    plugin: 'gotchibot',
    component: 'Spinner',
    surface: 'desktop',
    props: { word: 'Sauteing', message: null, suffix: '…', mode: 'tool-use' },
  })
  expect((await spinner.find({ type: 'Text' }))?.text).toMatch(thinks('Dino'))
  await spinner.unmount()
})

test('/gotchi cat switches the pet everywhere', async ($, on) => {
  engine(on, false)
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    const props = e.props as { word?: string }

    return <Text>{props.word ?? 'engine'}</Text>
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const answer = await $.command.run(gotchi('cat'))
  expect(JSON.stringify(answer)).toContain('Cat moved in.')

  const ui = await $.ui.mount(pane('desktop'))
  expect(await ui.find({ type: 'Button', text: /● Cat/ })).toBeTruthy()
  expect(await ui.find({ type: 'Button', text: /^Pat / })).toBeFalsy()
  await ui.unmount()

  await $.tool.call({ tool: 'Bash', command: 'ls' })
  const spinner = await $.ui.mount({
    plugin: 'gotchibot',
    component: 'Spinner',
    surface: 'desktop',
    props: { word: 'Sauteing', message: null, suffix: '…', mode: 'tool-use' },
  })
  expect((await spinner.find({ type: 'Text' }))?.text).toMatch(thinks('Cat', ['knocking ideas off the table']))
  await spinner.unmount()

  const wrong = await $.command.run(gotchi('hamster'))
  expect(JSON.stringify(wrong)).toContain('No pet called')
})

test('/gotchi fox and /gotchi gator show them in the pane and in the spinner', async ($, on) => {
  engine(on, false)
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    const props = e.props as { word?: string }

    return <Text>{props.word ?? 'engine'}</Text>
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.tool.call({ tool: 'Bash', command: 'ls' })

  for (const [id, name] of [
    ['fox', 'Fox'],
    ['gator', 'Gator'],
  ] as const) {
    const answer = await $.command.run(gotchi(id))
    expect(JSON.stringify(answer)).toContain(`${name} moved in.`)

    const ui = await $.ui.mount(pane('desktop'))
    expect(await ui.find({ type: 'Button', text: new RegExp(`● ${name}`) })).toBeTruthy()
    expect(JSON.stringify(await ui.drawn()).match(/"Svg"/g)?.length).toBe(10)
    await ui.unmount()

    const spinner = await $.ui.mount({
      plugin: 'gotchibot',
      component: 'Spinner',
      surface: 'desktop',
      props: { word: 'Sauteing', message: null, suffix: '…', mode: 'tool-use' },
    })
    expect((await spinner.find({ type: 'Text' }))?.text).toMatch(thinks(name))
    await spinner.unmount()
  }
})

const beside = (surface: 'desktop' | 'terminal') =>
  ({
    plugin: 'gotchibot',
    component: 'BesidePrompt',
    surface,
    props: {
      maxColumns: 40,
      floatRows: 20,
      floatColumns: 60,
      isWorking: false,
      view: {},
    },
  }) as const

test('beside the prompt: an animated face on desktop, a still one in a terminal, each changing with the mood', async ($, on) => {
  engine(on, true)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  // a terminal: half blocks, still
  const terminal = await $.ui.mount(beside('terminal'))
  const still = JSON.stringify(await terminal.drawn())
  expect(still).toMatch(/▀|▄|█/)
  await terminal.advance(5000)
  expect(JSON.stringify(await terminal.drawn())).toBe(still) // nothing moves on its own
  await terminal.unmount()

  // desktop: a Client plays the mood's loop in painted boxes, where the font does not stack
  // half blocks; it blinks after 2.6 s of idling and opens its eyes again
  const desktop = await $.ui.mount(beside('desktop'))
  expect(JSON.stringify(await desktop.drawn())).toContain('prompt-face.tsx')
  const open = JSON.stringify(await desktop.drawn({ in: 'face' }))
  expect(toasts).toEqual([])
  expect(open).toContain('backgroundColor')
  expect(open).not.toMatch(/▀|▄|█/)
  await desktop.advance(2650)
  const blink = JSON.stringify(await desktop.drawn({ in: 'face' }))
  expect(blink).not.toBe(open)
  await desktop.advance(200)
  expect(JSON.stringify(await desktop.drawn({ in: 'face' }))).toBe(open)

  await $.tool.call({ tool: 'Bash', command: 'npm run build' }) // fails: the pet cries
  await desktop.advance(0)
  const crying = JSON.stringify(await desktop.drawn({ in: 'face' }))
  expect(crying).not.toBe(open)
  await desktop.unmount()
})

test('the pet asks for the person only while a prompt really waits on them', async ($, on) => {
  const seen: (string | undefined)[][] = []
  const mood = async () => {
    const ui = await $.ui.mount(pane('desktop'))
    const label = (await ui.find({ type: 'Text', text: /^(Idle|Thinking|Digging|Needs you)$/ }))?.text
    const line = (await ui.find({ type: 'Text', text: /Asking|Waiting|question|npm/ }))?.text
    await ui.unmount()
    return [label, line]
  }
  on('command.register', () => ({ value: { command: 'gotchi' } }))
  on('store.get', () => ({ value: undefined }))
  on('store.set', () => ({ value: undefined }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.id', () => ({ value: 'session-3' }))
  on('session.state', (_, e) => ({ status: e.status }))
  // the engine running Bash: the first call is held for a permission prompt, the second
  // (auto mode's classifier allowing it) is not
  let prompt = true
  on('tool.call', async () => {
    if (prompt) {
      prompt = false
      await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' })
      seen.push(await mood())
      await $.session.state({ status: 'busy' })
      seen.push(await mood())
    } else {
      seen.push(await mood())
    }
    return { result: {} }
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  await $.tool.call({ tool: 'Bash', command: 'npm run build' })
  expect(seen[0]).toEqual(['Needs you', 'Asking to run Bash']) // a prompt on screen: it asks
  expect(seen[1]).toEqual(['Digging', 'Bash: npm run build']) // answered: back to digging

  await $.tool.call({ tool: 'Bash', command: 'npm test' })
  expect(seen[2]?.[0]).toBe('Digging') // nobody asked: it just digs

  // a question from Claude asks for them too
  await $.session.state({ status: 'waiting', waitingFor: 'input needed' })
  expect(await mood()).toEqual(['Needs you', 'Claude has a question for you'])
})

test('a new session brings another pet than the last one, a resumed session keeps its own', async ($, on) => {
  const store: Record<string, unknown> = { pet: 'dino', petSession: 'an-older-session' }
  on('command.register', () => ({ value: { command: 'gotchi' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.id', () => ({ value: 'session-3' }))
  on('store.get', (_, e) => ({ value: store[e.key] }))
  on('store.set', (_, e) => {
    store[e.key] = e.value
    return { value: undefined }
  })

  // session-3 with the dino last: the cat moves in, and the store says whose it is
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(store).toEqual({ pet: 'cat', petSession: 'session-3' })

  // session-3 again, resumed after /gotchi fox: the fox stays
  store.pet = 'fox'
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(store.pet).toBe('fox')
})

test('the spinner picks a line when the mood starts and keeps it, with lines of each pet in the mix', async ($, on) => {
  const word = async () => {
    const ui = await $.ui.mount({
      plugin: 'gotchibot',
      component: 'Spinner',
      surface: 'desktop',
      props: { word: 'Sauteing', message: null, suffix: '…', mode: 'tool-use' },
    })
    const text = (await ui.find({ type: 'Text' }))?.text
    await ui.unmount()
    return text
  }
  // the spinner while each command runs, read twice: a redraw keeps the line
  const during: (string | undefined)[][] = []
  on('command.register', () => ({ value: { command: 'gotchi' } }))
  on('store.get', () => ({ value: undefined }))
  on('store.set', () => ({ value: undefined }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.id', () => ({ value: 'session-3' }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('tool.call', async () => {
    during.push([await word(), await word()])
    return { result: {} }
  })
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>{(e.props as { word?: string }).word ?? 'engine'}</Text>
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.command.run(gotchi('fox'))

  for (let i = 0; i < 40; i++) await $.tool.call({ tool: 'Bash', command: 'ls' })
  const lines = new Set(during.map(([a, b]) => (expect(b).toBe(a), a)))
  for (const line of lines) expect(line).toMatch(/^Fox is (digging for answers|poking the terminal|sniffing out the bug)$/)
  // 40 picks from three lines: the fox's own turns up
  expect(lines.has('Fox is sniffing out the bug')).toBe(true)
})
