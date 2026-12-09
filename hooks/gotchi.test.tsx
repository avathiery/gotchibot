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

// A typed /gotchi run: the engine stamps origin and presentation itself
const gotchi = (args: string) => ({ command: 'gotchi', args }) as unknown as CommandRunInput

function engine(on: On, isError: boolean) {
  on('session.id', () => ({ value: 'session-3' })) // an id whose pet, with none before it, is the dino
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
  expect((await spinner.find({ type: 'Text' }))?.text).toBe('Dino is thinking')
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
  expect((await spinner.find({ type: 'Text' }))?.text).toBe('Cat is thinking')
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
    expect((await spinner.find({ type: 'Text' }))?.text).toBe(`${name} is thinking`)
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

test('beside the prompt: a still pixel face on every surface, which changes with the mood', async ($, on) => {
  engine(on, true)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const drawn: string[] = []
  for (const surface of ['desktop', 'terminal'] as const) {
    const ui = await $.ui.mount(beside(surface))
    const look = JSON.stringify(await ui.drawn())
    // half blocks in a terminal; painted boxes on desktop, where the font does not stack them
    if (surface === 'terminal') expect(look).toMatch(/▀|▄|█/)
    else expect(look).not.toMatch(/▀|▄|█/)
    if (surface === 'desktop') expect(look).toContain('backgroundColor')
    const before = JSON.stringify(await ui.drawn())
    await ui.advance(5000)
    expect(JSON.stringify(await ui.drawn())).toBe(before) // nothing moves on its own
    drawn.push(before)
    await ui.unmount()
  }

  await $.tool.call({ tool: 'Bash', command: 'npm run build' }) // fails: the pet cries
  const crying = await $.ui.mount(beside('desktop'))
  expect(JSON.stringify(await crying.drawn())).not.toBe(drawn[0])
  await crying.unmount()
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
