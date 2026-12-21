// What people and signs say. Kept apart from the logic so the words are easy to edit.

import type { SaveState } from './state.ts';
import type { NpcId, ToolId } from './types.ts';

export const NPC_NAMES: Record<NpcId, string> = {
  elder: 'Elder Maple',
  pell: 'Pell',
  juniper: 'Juniper',
  oren: 'Oren',
  sage: 'Old Tamsin',
};

export const INTRO = [
  'For a hundred years the three bells of Hearthwick rang at dusk, and the Hush kept to the far side of the hills.',
  'Then one still night the Hush crept down, took the bells, and hid them in the wild places of the vale.',
  'Wren, the bell-keeper\u2019s apprentice, takes up the old warden\u2019s blade. Someone has to bring them home.',
];

const bellCount = (s: SaveState) => s.bells.filter(Boolean).length;

export function npcLines(id: NpcId, s: SaveState): string[] {
  const n = bellCount(s);
  switch (id) {
    case 'elder':
      if (s.finished) return ['Listen to that. The vale sounds like home again. Thank you, Bellwarden.'];
      if (n === 3) return ['All three! Go and hang them in the belfry, child. The whole town is waiting.'];
      if (!s.bells[0])
        return [
          'Wren! The Rootbell was carried down into the Hollow, under the great tree in Rootwood. Go east, then south.',
          'Swing your blade with the attack button. The wilds are not kind, so keep an eye on your lanterns.',
        ];
      if (!s.bells[1])
        return [
          'The Rootbell is home. Bless you.',
          'That lamp of yours throws a hot ember. Bramble burns, and so does the thicket on the road north of the east path. The Mirebell sank into the cistern up there.',
        ];
      return [
        'Two bells. Only the Stonebell is left, up at the Spire on the peak.',
        'With boots like those, the river fords north of town are no trouble. Cross by the meadow and climb.',
      ];
    case 'pell':
      return ['Welcome! What can I get you?'];
    case 'juniper':
      if (n === 0) return ['I saw a moth glowing in the dark woods. I bet they hate the light!'];
      if (n === 1) return ['Grandpa says blocks in old ruins sit on stone plates for a reason. Push them where they belong!'];
      if (n === 2) return ['Stone beetles have hard faces. Hit them in the back!'];
      return ['You found them all? Can I ring one? Please?'];
    case 'oren':
      if (s.tools.boots) return ['Fine boots! There\u2019s a chest on a sandbar here I could never reach. It\u2019s yours if you can wade to it.'];
      return [
        'The shallows are only knee-deep, but the mud would swallow you without proper wading boots.',
        'They say the old cistern keeper in the mire had a pair.',
      ];
    case 'sage':
      if (s.tools.handbell)
        return ['That bell has a clear voice. Ring it near the stone guardians and they will freeze. Ring it near a chime gate and it will open.'];
      return [
        'Climbing to the Spire? The stone things up there only listen to a bell\u2019s voice.',
        'Hit the beetles from behind until you find one to ring.',
      ];
  }
}

export const BELFRY_TEXT = (n: number): string[] => {
  if (n === 0) return ['The belfry is empty. Three hooks wait for three bells.'];
  if (n < 3) return [`${n} of 3 bells hang in the belfry. ${3 - n === 1 ? 'One more' : 'Two more'} to find.`];
  return ['All three bells hang in the belfry.'];
};

export const TOOL_TEXT: Record<ToolId, { title: string; text: string }> = {
  lamp: {
    title: 'Ember lamp',
    text: 'Press the item button to throw a hot ember. It burns bramble, lights braziers and lights up dark rooms.',
  },
  boots: {
    title: 'Wading boots',
    text: 'You can wade through shallow water now. They work on their own.',
  },
  handbell: {
    title: 'Hand bell',
    text: 'Press the item button to ring it. Its voice stuns enemies nearby and opens chime gates.',
  },
};

export const BELL_NAMES = ['Rootbell', 'Mirebell', 'Stonebell'] as const;

export const ENDING = [
  'Wren hangs the Stonebell beside its sisters and pulls the rope.',
  'The three bells ring out over Hearthwick, over the mire and the peak and the deep woods, and the Hush slips back over the hills where it belongs.',
  'That night the whole town sleeps with the windows open.',
];
