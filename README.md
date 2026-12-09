# GotchiBot for Claude Code

A pixel pet (dino, cat, raccoon, fox or gator) that lives in Claude Code and shows what Claude is doing.

## Install

At the prompt of Claude Code in a terminal:

```
/plugin install gotchibot --marketplace avathiery/gotchibot
```

Answer `y` to add the marketplace, then pick where to install it (your user scope is first).

From a shell:

```
claude plugin install gotchibot --marketplace avathiery/gotchibot
```

In the Claude desktop app: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `avathiery/gotchibot`, then add the plugin **gotchibot**.

To get a newer version later: `claude plugin update gotchibot`.

## What it does

Switch pet with `/gotchi cat`, `/gotchi raccoon`, `/gotchi fox`, `/gotchi gator` or `/gotchi dino`, or with the buttons in the pane. Each new session brings a different pet at random; a switch lasts for that session.

| Claude is... | Your pet is | Its face beside the prompt | The spinner says, for example |
| --- | --- | --- | --- |
| idle | idle | eyes open, blinking, breathing | |
| working out a reply | thinking, head tilting | looking one way, then the other | Dino is doing big brain things |
| reading files or searching | reading, nodding | looking down, nodding | Raccoon is rummaging through the files |
| editing files | building, hammering | a firm mouth, squinting at each blow | Gator is chomping through the code |
| running commands | digging | looking down, a sweat drop running down | Fox is sniffing out the bug |
| hitting a failed step | crying | tears running, mouth wobbling | Cat is having a little cry (and fixing it) |
| waiting on you (a permission prompt, a question, a plan to approve) | jumping and waving | mouth open, hopping | |
| compacting the conversation | eating a context cookie | chewing a cookie | Dino is munching a context cookie |
| finished | happy dance | eyes shut, blushing, bouncing | |
| left alone for 5 minutes | sleeping | eyes shut, breathing slowly | |

In the desktop app the face beside the prompt plays a short loop for its mood, and rests when the window is in the background or the app asks for less motion; it stays in its spot above the prompt. A terminal shows the same face, still. The spinner picks its line when the mood starts and keeps it until the mood changes; each pet has a few lines of its own.

Where it shows:

- **Side pane** (`/gotchi`, opens by itself in the desktop app): the animated pet, what it is doing, and session stats. Switch pets from there too.
- **Beside the prompt**: a small pixel face with its own look for each mood, animated in the desktop app and still in a terminal.

![The faces beside the prompt: Dino, Cat, Raccoon, Fox and Gator in each mood](docs/faces.png)
- **Spinner row**: "Cat is batting at bugs…" instead of the usual word.

## Auto mode and other permission modes

The pet only says "Needs you" while Claude Code is really waiting on you. In auto mode, a call the classifier approves runs without asking you, so the pet keeps doing what it was doing; if auto mode passes a call to you, the pet asks. In the default mode it asks whenever a permission prompt is up, and in bypass mode, where nothing is asked, it never does.

## Made by

[Ava Thiery](https://www.avathiery.com/). The pets in the side pane are drawn and animated in Rive, and the faces beside the prompt are drawn by hand, a pixel per character cell, with their animation frames. `hooks/art.ts` and `hooks/art-<pet>.ts` are generated from both, so edit the art there rather than in these files.

MIT licensed, see [LICENSE](LICENSE).
