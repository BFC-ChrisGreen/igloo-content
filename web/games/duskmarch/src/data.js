// Duskmarch: the rules in numbers. Goods, prices, loot, enemies, the hero.

export const GOAL = 15000, START_SILVER = 3000, CAPACITY = 5, TAX = 0.05;
// trade goods: made in one town, worth more the further you carry them
export const GOODS = [
  { id: 'wheat', name: 'Wheat sacks', from: 'brindle', buy: 420, col: '#e8c66a' },
  { id: 'cider', name: 'Apple cider', from: 'brindle', buy: 640, col: '#d8743a' },
  { id: 'silk', name: 'Silk bolts', from: 'ashtar', buy: 880, col: '#c86ad8' },
  { id: 'spice', name: 'Spice jars', from: 'ashtar', buy: 700, col: '#e85a3a' },
  { id: 'fish', name: 'Salted fish', from: 'saltgate', buy: 360, col: '#8ac8e8' },
  { id: 'salt', name: 'Sea salt', from: 'saltgate', buy: 520, col: '#e8eef4' },
];
export const DIST_BONUS = 2.0;      // +200% for every 1000 m carried
export const DEMAND_DROP = 0.07;    // each crate sold in a town lowers its price there
export const DEMAND_MIN = 0.45, DEMAND_RECOVER = 0.012; // per second back towards normal

// loot and gathered things, sold to any general goods vendor
export const ITEMS = {
  pelt: { name: 'Wolf pelt', value: 140 },
  horn: { name: 'Imp horn', value: 210 },
  badge: { name: 'Bandit badge', value: 320 },
  herb: { name: 'Sunleaf herb', value: 110 },
  ore: { name: 'Copper ore', value: 170 },
  fish: { name: 'Fresh fish', value: 150 },
};
export const ENEMIES = {
  wolf: { name: 'Grey wolf', hp: 48, dmg: 7, speed: 6.2, range: 2.0, windup: 0.5, xp: 12, drop: 'pelt', silver: 30, size: 1 },
  imp: { name: 'Sand imp', hp: 70, dmg: 9, speed: 4.6, range: 2.1, windup: 0.6, xp: 18, drop: 'horn', silver: 45, size: 1 },
  bandit: { name: 'Bandit', hp: 105, dmg: 12, speed: 5.0, range: 2.3, windup: 0.7, xp: 26, drop: 'badge', silver: 80, size: 1 },
  chief: { name: 'Vask the Red', hp: 520, dmg: 20, speed: 4.6, range: 2.9, windup: 0.9, xp: 140, drop: 'badge', silver: 2500, size: 1.45, boss: true },
};
export const SPOT_COUNT = { wolf: 5, imp: 5, bandit: 4 };
export const RESPAWN = 14;

export const HERO = {
  hp: 120, walk: 5.2, run: 7.4, ride: 16,
  combo: [{ dmg: 13, t: 0.36 }, { dmg: 15, t: 0.36 }, { dmg: 26, t: 0.55 }], // light attack chain
  reach: 3.0, arc: 75,
  spin: { dmg: 24, r: 3.6, cd: 1.6, t: 0.6 },
  dodge: { dist: 5.5, cd: 0.9, t: 0.32 },
  gale: { dmg: 44, len: 10, cd: 7, t: 0.45 },
};
export const levelXp = (lv) => 60 + lv * 45;

export const PRACTISED = [
  ['Profit', 'Profit per crate = selling price − buying price − tax. A big price is not a big profit if it cost a lot.'],
  ['Margin', 'Margin = profit ÷ selling price. It tells you which goods are worth your limited space.'],
  ['Supply and demand', 'Every crate you sold in a town lowered the price there. Spread your sales or wait for demand to recover.'],
  ['Distance and risk', 'Carrying goods further paid more, but the roads had bandits. Higher reward, higher risk.'],
  ['Opportunity cost', 'Time spent fighting or gathering was time not trading. Choosing is giving something up.'],
];
