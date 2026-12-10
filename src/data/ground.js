// Things a king's ground grows by itself. `spawned` pieces are never sold in the shop and have no recipe.
import { V, def } from './pieceKit.js?v=6143b76';

export const COIN_MAX = 64;
export const GRAVE_MAX = 10;
export const GRAVE_STEP = 0.15; // health and damage per tombstone level

const spawned = (rest) => ({ spawned: true, shop: false, cost: 0, ...rest });

export const groundPieces = {
  fortune_coin: def('fortune_coin', 'Fortune Coin', '🪙', 1, 'item', `Sell it for its worth (starts at 1). After each won fight it has a 50% chance to double, up to ${COIN_MAX}.`, V('cylinder', 0xffcc22, 0xfff0a0, 0.4, 0.3),
    spawned({ coin: true, stats: { hp: 6 }, tags: ['buff', 'gem'] })),
  tombstone: def('tombstone', 'Tombstone', '🪦', 1, 'wall', `When a fight starts: 2 in 3 chance a skeleton climbs out, 1 in 3 chance the stone gains a level (up to ${GRAVE_MAX}). Each level gives it and its skeletons +15% health and damage. It cannot be moved, only sold, and a new one rises on any hex around the king left empty when a fight starts.`, V('box', 0x8a8a96, 0x7fffd4, 0.9, 0.35),
    spawned({ grave: true, solid: true, stats: { hp: 90 }, tags: ['wall', 'shadow'] })),
  skeleton: def('skeleton', 'Skeleton', '💀', 1, 'hero', 'Weak and slow, but it will walk any distance to reach a foe. Crumbles when time rewinds.', V('cylinder', 0xe8e4d0, 0x7fffd4, 0.8, 0.3),
    spawned({ summoned: true, leash: 99, speed: 0.6, stats: { hp: 55, dmg: 4, range: 1.4, rate: 0.8 }, attack: { type: 'melee', cleave: 1 }, tags: ['melee', 'shadow'] })),
};
