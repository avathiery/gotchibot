# GotchiBot for Claude Code

A pixel pet (dino, cat or raccoon) that lives in Claude Code and shows what Claude is doing.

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

Switch pet with `/gotchi cat`, `/gotchi raccoon` or `/gotchi dino`, or with the buttons in the pane. The choice is remembered across sessions.

| Claude is... | Your pet is |
| --- | --- |
| working out a reply | thinking, head tilting |
| reading files or searching | reading, nodding |
| editing files | building, hammering |
| running commands | digging |
| hitting a failed step | crying |
| waiting on you (a permission prompt, a question, a plan to approve) | jumping and waving |
| compacting the conversation | eating a context cookie |
| finished | happy dance |
| left alone for 5 minutes | sleeping |

Where it shows:

- **Side pane** (`/gotchi`, opens by itself in the desktop app): the animated pet, what it is doing, and session stats. Switch pets from there too.
- **Beside the prompt**: a small pixel face that follows the same mood.
- **Spinner row**: "Dino is digging…" instead of the usual word.

## Auto mode and other permission modes

The pet only says "Needs you" while Claude Code is really waiting on you. In auto mode, a call the classifier approves runs without asking you, so the pet keeps doing what it was doing; if auto mode passes a call to you, the pet asks. In the default mode it asks whenever a permission prompt is up, and in bypass mode, where nothing is asked, it never does.

## Made by

[Ava Thiery](https://www.avathiery.com/). The pets are drawn and animated in Rive; `hooks/art.ts` is generated from those Rive scenes, so edit the art there rather than by hand.

MIT licensed, see [LICENSE](LICENSE).
