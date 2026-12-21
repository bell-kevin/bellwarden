# Bellwarden

[Play Bellwarden](https://bell-kevin.github.io/bellwarden/) · [Report a problem](https://github.com/bell-kevin/bellwarden/issues)

The Hush took the three bells of Hearthwick. As Wren, the bell-keeper’s apprentice, explore the vale, solve three dungeons and bring the bells home. This single-player pixel-art adventure runs in a browser on phones, tablets and desktops.

Start by following the road east from the village. Turn south at Rootwood and look for the entrance in the great tree. The elder in the northwest house can help you find the next bell.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Walk or push a block | Arrows or WASD | Hold or drag on the direction pad |
| Swing the sword, talk, read a sign or open a chest | Space or Z | Action |
| Use the selected item | X | Lamp or Bell |
| Change items | C | Swap |
| View the guide and story | M | Book |
| Toggle sound | V | Speaker |
| Pause or start over | Esc or P | Pause |
| Select a dialogue response | Up or down, then Enter | Tap a response |

Face a person or object before using Action. Hold a direction against a lock to use a key. Keys stay in their dungeon. Boots work automatically. When all three bells are back, stand by the village belfry, face it and use Action.

## Saving

Progress saves in this browser on this device. Reloading starts at the entrance of the last saved room. Taking a fall keeps your equipment and puzzle progress. Starting a new adventure from the pause menu replaces your save after confirmation. You can play with browser storage disabled, but the game will not persist across visits.

## Development

Use a current Node.js 22 LTS release or Node.js 24. Install the locked dependencies with `npm ci`, then run `npm run dev`.

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run preview
```

Vite builds the static site into `dist/` with relative URLs. The game has no runtime packages. The browser drives the same fixed-step simulation as the tests. The renderer, input handling, audio and HUD live in `src/ui/`. The room definitions and rules live in `src/game/`.

## License

Copyright (C) 2026 Kevin Bell. Free software under the [GNU Affero General Public License](LICENSE).
