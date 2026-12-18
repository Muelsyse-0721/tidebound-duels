# tidebound-duels

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/Muelsyse-0721/tidebound-duels/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/Muelsyse-0721/tidebound-duels/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

**Tidebound Duels** is an original lane-battling card game. The throne
drowned a hundred years ago; tonight you, Warden of the Ember Court,
duel the Drowned Queen across three lantern-lit lanes — the Ember
Court ✦, the Tide Court ☾ and the Thorn Court ❖.

Spend lantern-light (it refills and grows each turn, up to ten) to
play creatures and rites from a 30-card deck. Creatures fight inside
their lane: Guards must be answered first, Rush strikes at once,
Venom kills with a scratch, Splash bites the neighbours, Drain heals
you, Shield eats the first blow, and Rally lifts the whole lane.
Hold a lane at the end of your turn to earn Dominion. Bring the
Queen from 24 life to 0 before the tide takes you — and mind the
fatigue when your deck runs dry.

Three difficulties (Story / Duel / Abyss), a redraw on turn one, a
duel log, synthesized sound with no audio files, keyboard play
(`1`–`7` pick a card, `Q`/`W`/`E` choose a lane, `Space` ends the
turn), and a persistent win/loss record. Every card's art is drawn
in code — no image files, no network requests, fully offline.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Or open `game/index.html` directly in a desktop browser. Add
`?seed=7` to replay a fixed shuffle; `?shot=title|battle|spell|victory`
stages the scenes used for the entry screenshots.

## Layout

- `game/` — the static game: `index.html`, `style.css`,
  `js/cards.js` (the 32-card pool and deck), `js/game.js` (engine,
  AI opponent, rendering), `js/audio.js` (synthesized cues)
- `main.ts` — hands the entry in: copies `game/` and `screenshots/`
  to the output directory and writes `dossier.json` with
  `buildDossier` from `vendor/makefun-game.ts`
- `screenshots/` — real renders of the game in Chrome

Built for the make.fun bounty
[Make the best card game](https://make.fun/bounty/best-card-game-20261218-0000).
Join make.fun with referral code `dn46qn0d`:
https://make.fun/?ref=dn46qn0d
