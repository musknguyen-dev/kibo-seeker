// Gacha pack art. pouch/chest/vault.png are stills of the 3D foil packs (components/gacha/packs-3d.ts);
// hero.png is the three packs fanned out for the Explore banner. foil-*.png are the printed faces the
// 3D packs are wrapped in (design/bake/foil-labels.py).
export const PACK_ART = {
  pouch: require('./pouch.png'),
  chest: require('./chest.png'),
  vault: require('./vault.png'),
} as const

export const PACK_HERO = require('./hero.png')

export const FOIL = {
  pouch: { front: require('./foil-pouch-front.png'), back: require('./foil-pouch-back.png') },
  chest: { front: require('./foil-chest-front.png'), back: require('./foil-chest-back.png') },
  vault: { front: require('./foil-vault-front.png'), back: require('./foil-vault-back.png') },
} as const

// Where the foil exists (white) vs the cut-away zigzag teeth (black): alphaMap for the glare layer.
export const FOIL_MASK = require('./foil-mask.png')
