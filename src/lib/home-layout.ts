/**
 * Accueil en quatre blocs : ordre et masquage, enregistrés sur l’appareil.
 * Une préférence absente ou illisible reprend l’ordre par défaut, sans rien effacer d’autre.
 */
export const HOME_BLOCKS = ['prayer', 'dhikr', 'adhkar', 'circle'] as const;
export type HomeBlockId = (typeof HOME_BLOCKS)[number];

export type HomeLayout = {
  order: HomeBlockId[];
  hidden: HomeBlockId[];
};

export const DEFAULT_HOME_LAYOUT: HomeLayout = {
  order: [...HOME_BLOCKS],
  hidden: [],
};

const isBlock = (x: unknown): x is HomeBlockId => typeof x === 'string' && (HOME_BLOCKS as readonly string[]).includes(x);

/** Normalise une valeur stockée. Les blocs inconnus sont ignorés ; aucun bloc connu n’est perdu de l’ordre. */
export function normalizeHomeLayout(raw: unknown): HomeLayout {
  const o = raw && typeof raw === 'object' ? (raw as Partial<HomeLayout>) : {};
  const seen = new Set<HomeBlockId>();
  const order: HomeBlockId[] = [];
  if (Array.isArray(o.order)) {
    for (const id of o.order) {
      if (!isBlock(id) || seen.has(id)) continue;
      seen.add(id);
      order.push(id);
    }
  }
  for (const id of HOME_BLOCKS) if (!seen.has(id)) order.push(id);
  const hidden: HomeBlockId[] = [];
  if (Array.isArray(o.hidden)) {
    for (const id of o.hidden) {
      if (isBlock(id) && !hidden.includes(id)) hidden.push(id);
    }
  }
  return { order, hidden };
}

export function visibleHomeBlocks(layout: HomeLayout): HomeBlockId[] {
  const clean = normalizeHomeLayout(layout);
  return clean.order.filter((id) => !clean.hidden.includes(id));
}

export function moveHomeBlock(layout: HomeLayout, id: HomeBlockId, dir: -1 | 1): HomeLayout {
  const clean = normalizeHomeLayout(layout);
  const i = clean.order.indexOf(id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= clean.order.length) return clean;
  const order = [...clean.order];
  const swap = order[i];
  order[i] = order[j];
  order[j] = swap;
  return { ...clean, order };
}

export function toggleHomeBlock(layout: HomeLayout, id: HomeBlockId): HomeLayout {
  const clean = normalizeHomeLayout(layout);
  const hidden = clean.hidden.includes(id) ? clean.hidden.filter((x) => x !== id) : [...clean.hidden, id];
  return { ...clean, hidden };
}
