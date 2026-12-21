// Placeholder entry point until the game's screen, sound and controls land.
import { Game } from './game/game.ts';

const g = new Game();
const el = document.getElementById('app');
if (el) el.textContent = `Bellwarden is on its way. The hero waits in ${g.room.area.name}.`;
