// What a scan can find on each kind of world, and what each find does to the voyage: fuel to
// burn, hull mended or lost, survey data worth credits once banked, or coordinates that pull
// the route further out.

export const DISCOVERY = {
  ice:     { title: 'Ice Fields',        color: '#8fe3ff', blurb: 'Clean water ice. The tanks drink deep.' },
  siphon:  { title: 'Deep Siphon',       color: '#7fd6c2', blurb: 'Skimmed volatiles from the upper bands.' },
  spores:  { title: 'Living Spores',     color: '#9cf06b', blurb: 'Drifting spore-mats that answer the lamp.' },
  lattice: { title: 'Singing Lattice',   color: '#f0c46b', blurb: 'A crystal lattice humming on a carrier wave.' },
  ore:     { title: 'Glass Ore Vein',    color: '#ffb36b', blurb: 'Volcanic glass threaded with rare metal.' },
  whales:  { title: 'Tide Chorus',       color: '#6bb8ff', blurb: 'Something vast sings beneath the ice-sea.' },
  wreck:   { title: 'Wreck',             color: '#d8c9a8', blurb: 'A lost surveyor. Salvage and spare plating.' },
  beacon:  { title: 'Echo Beacon',       color: '#ff7ad9', blurb: 'An old beacon still calling. It points outward.' },
  lens:    { title: 'Gravity Lens',      color: '#c79bff', blurb: 'The planet bends starlight: distant worlds come clear.' },
  storm:   { title: 'Ion Storm',         color: '#ff6b6b', blurb: 'The sweep drew lightning. Plating scorched.' },
  flare:   { title: 'Solar Flare',       color: '#ff8f5a', blurb: 'The star flared mid-scan. Hull blistered.' },
  vault:   { title: 'Precursor Vault',   color: '#ffe27a', blurb: 'A sealed vault older than the Reach itself.' },
};

/** Weighted find tables for each kind of world. */
export const FINDS_BY_KIND = {
  ocean:   [['whales', 45], ['wreck', 25], ['beacon', 30]],
  ember:   [['ore', 50], ['flare', 30], ['lattice', 20]],
  ice:     [['ice', 70], ['beacon', 20], ['wreck', 10]],
  gas:     [['siphon', 55], ['storm', 30], ['lens', 15]],
  verdant: [['spores', 60], ['beacon', 20], ['whales', 20]],
  crystal: [['lattice', 55], ['lens', 30], ['ore', 15]],
  dust:    [['wreck', 50], ['ore', 30], ['beacon', 20]],
  storm:   [['storm', 50], ['beacon', 25], ['lattice', 25]],
  hollow:  [['vault', 100]],
};

/**
 * Roll the concrete effect of a find on a world of the given ring: { fuel, hull, data } deltas
 * (data is survey data in credits, unbanked until docking) plus `reveal` / `lens` flags.
 */
export function rollEffect(type, ring, random, ringValue) {
  const v = ringValue[ring] ?? 1;
  const r = (lo, hi) => Math.round(random.range(lo, hi));
  switch (type) {
    case 'ice': return { fuel: r(30, 44), hull: 0, data: r(30, 50) };
    case 'siphon': return { fuel: r(20, 30), hull: 0, data: Math.round(r(40, 70) * v) };
    case 'spores': return { fuel: 0, hull: 0, data: Math.round(r(120, 170) * v) };
    case 'lattice': return { fuel: 0, hull: 0, data: Math.round(r(190, 260) * v) };
    case 'ore': return { fuel: 0, hull: 0, data: Math.round(r(140, 200) * v) };
    case 'whales': return { fuel: 0, hull: 0, data: Math.round(r(160, 230) * v) };
    case 'wreck': return { fuel: r(10, 18), hull: r(20, 34), data: Math.round(r(50, 80) * v) };
    case 'beacon': return { fuel: 0, hull: 0, data: Math.round(r(70, 100) * v), reveal: true };
    case 'lens': return { fuel: 0, hull: 0, data: Math.round(r(60, 90) * v), lens: true };
    case 'storm': return { fuel: 0, hull: -r(12, 22), data: Math.round(r(110, 160) * v) };
    case 'flare': return { fuel: 0, hull: -r(10, 18), data: Math.round(r(70, 110) * v) };
    case 'vault': return { fuel: r(10, 20), hull: 0, data: r(950, 1350) };
    default: return { fuel: 0, hull: 0, data: 0 };
  }
}
