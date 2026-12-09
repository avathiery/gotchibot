export type Mood =
  | 'idle'
  | 'thinking'
  | 'reading'
  | 'building'
  | 'digging'
  | 'crying'
  | 'needs'
  | 'eating'
  | 'happy'
  | 'sleeping'

export type Pet = 'dino' | 'cat' | 'raccoon' | 'fox' | 'gator'

export type Stats = { turns: number; meals: number; tears: number }

declare module 'claude-code' {
  interface PluginState {
    gotchibot: { pet: Pet; mood: Mood; detail: string; spin: string; stats: Shaped<Stats> }
  }
}
