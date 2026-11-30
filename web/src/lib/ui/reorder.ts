// Ordering helpers for lists with a `sort` column (sectors, subsectors, sizes, personas).

/** Moves item `index` one step up (-1) or down (+1); out of range = same list. */
export function move<T>(list: T[], index: number, dir: -1 | 1): T[] {
  const j = index + dir;
  if (index < 0 || j < 0 || j >= list.length) return list;
  const next = [...list];
  [next[index], next[j]] = [next[j], next[index]];
  return next;
}

/** `sort = position * 10` for every item whose stored sort differs (old data may all be 0). */
export function sortPatches(list: { id: string; sort: number }[]): { id: string; sort: number }[] {
  return list.map((it, i) => ({ id: it.id, sort: i * 10 })).filter((p, i) => list[i].sort !== p.sort);
}
