// Pipedrive API (server only). Token: PIPEDRIVE_API_TOKEN. PIPEDRIVE_API_URL only exists for tests
// (a fake Pipedrive). Ported from the old app (siteProspec-o src/lib/pipedrive.server.ts).

const API_V2 = "https://api.pipedrive.com/api/v2";
const base = () => process.env.PIPEDRIVE_API_URL ?? API_V2;
// v1 only for what v2 lacks (the card history, /deals/{id}/flow)
const baseV1 = () => (process.env.PIPEDRIVE_API_URL ? `${process.env.PIPEDRIVE_API_URL}/v1` : "https://api.pipedrive.com/v1");

type Page<T> = { success?: boolean; data?: T; additional_data?: { next_cursor?: string | null } };

function token() {
  const t = (process.env.PIPEDRIVE_API_TOKEN ?? "").trim();
  if (!t) throw new Error("PIPEDRIVE_API_TOKEN não configurado nesta implantação");
  return t;
}

async function raw<T>(path: string): Promise<Page<T>> {
  const res = await fetch(`${base()}${path}`, { headers: { "x-api-token": token(), accept: "application/json" } });
  if (!res.ok) throw new Error(`Pipedrive ${res.status} em ${path.split("?")[0]}`);
  const body = (await res.json()) as Page<T>;
  if (body.success === false || body.data === undefined) throw new Error(`Pipedrive sem dados em ${path.split("?")[0]}`);
  return body;
}

/** One API v2 call: its `data`. */
export async function pd<T>(path: string): Promise<T> {
  return (await raw<T>(path)).data as T;
}

/** A whole cursor-paginated v2 list, 500 per page. */
export async function pdAll<T>(path: string): Promise<T[]> {
  const out: T[] = [];
  let cursor: string | null | undefined = null;
  do {
    const sep = path.includes("?") ? "&" : "?";
    const page: Page<T[]> = await raw<T[]>(`${path}${sep}limit=500${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`);
    out.push(...(page.data ?? []));
    cursor = page.additional_data?.next_cursor;
  } while (cursor);
  return out;
}

type PageV1<T> = { data?: T[] | null; additional_data?: { pagination?: { more_items_in_collection?: boolean; next_start?: number } } };

/** A whole v1 list, paginated by `start`. */
export async function pdV1All<T>(path: string): Promise<T[]> {
  const out: T[] = [];
  let start: number | null = 0;
  while (start !== null) {
    const sep = path.includes("?") ? "&" : "?";
    const res = await fetch(`${baseV1()}${path}${sep}start=${start}&limit=500`, { headers: { "x-api-token": token(), accept: "application/json" } });
    if (!res.ok) throw new Error(`Pipedrive ${res.status} em ${path.split("?")[0]}`);
    const body = (await res.json()) as PageV1<T>;
    out.push(...(body.data ?? []));
    const pg = body.additional_data?.pagination;
    start = pg?.more_items_in_collection && pg.next_start !== undefined ? pg.next_start : null;
  }
  return out;
}

/** Splits ids for the `?ids=` endpoints (100 per call). */
export const chunks = <T>(v: readonly T[], n = 100) => Array.from({ length: Math.ceil(v.length / n) }, (_, i) => v.slice(i * n, i * n + n));
