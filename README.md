# Bellwarden

[**Play Bellwarden**](https://bell-kevin.github.io/bellwarden/) · [Report a problem](https://github.com/bell-kevin/bellwarden/issues)

Three bells have gone missing from the belfry at Hearthwick. As Wren, a bell-keeper’s apprentice, follow the old paths across the Vale, defeat the three guardians and bring the bells home.

This original pixel-art adventure runs in a browser on a phone, tablet or desktop. It includes 16 outdoor areas, three interiors, 21 dungeon rooms, three boss fights, a shop and an ending. The game draws its own sprites and synthesizes the music and effects locally. Sound starts muted and remembers your setting on this device.

## How to play

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move | Arrow keys or WASD | Hold or drag the direction pad |
| Attack, talk, read or open | Space or Z | Action |
| Use your selected tool | X | Lamp or Bell |
| Switch tools | C | Swap |
| Field guide, story and map | M | Book icon |
| Sound | V | Speaker icon |
| Pause or start over | Escape or P | Pause icon |
| Select a dialogue option | Up or Down, then Enter | Tap the option |

Stand next to a person, sign, chest or the belfry and face it before pressing Action. Elder Maple lives in the house on the left. For your first bell, leave Hearthwick to the east, keep going east into Rootwood, then turn south toward the great tree.

- Cut bushes with your sword. Bring glimmers to Pell in the house on the right.
- Walk into a locked door to spend a key. Keys stay in the dungeon where you found them.
- Keep pushing a block to slide it onto a plate. Leave the room and return to reset an unfinished puzzle.
- Use the lamp to light braziers and burn brambles. Boots work automatically. The hand bell stuns nearby enemies.
- After each guardian falls, collect the bell and lantern wick. The glowing stairs take you back outside.
- Return to the belfry with all three bells to finish the story.

The game saves a checkpoint on this browser when you enter a room or make progress. Reloading opens a confirmation screen before you return to the room entrance. Storage may be unavailable in private browsing. Starting over asks for confirmation before replacing your save.

## Run locally

Use Node.js 22.18 or newer with npm.

```sh
npm ci
npm run dev
```

The engine in `src/game` is independent of the browser. The entry point in `src/main.ts` handles menus, saves and a fixed 60 Hz simulation. The renderer, terrain, controls, map and audio live in `src/ui`.

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run preview
```

Tests cover combat, boss rewards, saves, room boundaries, puzzles, the full progression graph and spending keys in different orders. The production build writes relative asset URLs to `dist/`. To deploy a fork, choose **GitHub Actions** as the Pages source under repository settings. The deployment workflow runs the checks and publishes the build after pushes to `main`.

Copyright (C) 2026 Kevin Bell. Free software under the [GNU Affero General Public License](LICENSE), version 3 or later.
