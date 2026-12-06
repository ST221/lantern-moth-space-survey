// Names for the stars, worlds and wrecks of the Veil Reach, grown from syllables so every
// seed charts a sector no one has named before.

const OPEN = ['Ve', 'Ossu', 'Thal', 'Kir', 'Ama', 'Sol', 'Neh', 'Ivo', 'Cael', 'Mor', 'Ysa', 'Bre', 'Qua', 'Drae', 'Lio', 'Zeph', 'Ura', 'Hes', 'Tor', 'Fen'];
const MID = ['ra', 'lu', 'mae', 'ven', 'ti', 'sha', 'ro', 'qui', 'de', 'na', 'or', 'ith', 'el', 'an'];
const CLOSE = ['var', 'dis', 'th', 'mir', 'kesh', 'on', 'ae', 'oth', 'is', 'une', 'ar', 'ex', 'yl', 'en'];
const NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI'];

const WRECKS = ['Patient Heron', 'Salt Lantern', 'Ninth Answer', 'Quiet Ledger', 'Amber Gull', 'Long Vigil', 'Wren of Ossa'];
const HIDDEN = ['The Hollow Choir', 'Gate of Seven Lamps', 'The Drowned Orrery', 'Ninefold Hush', 'The Ember Cradle'];

export function makeName(random, syllables = 2) {
  let name = random.pick(OPEN);
  for (let i = 1; i < syllables; i += 1) name += random.pick(MID);
  return name + random.pick(CLOSE);
}

export function starName(random) {
  return makeName(random, random() < 0.5 ? 1 : 2);
}

export function planetName(star, index) {
  return `${star} ${NUMERALS[index] ?? index + 1}`;
}

export function wreckName(random) {
  return random.pick(WRECKS);
}

export function hiddenName(index) {
  return HIDDEN[index % HIDDEN.length];
}
