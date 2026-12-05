// Pipedrive API (server only). Token: PIPEDRIVE_API_TOKEN. PIPEDRIVE_API_URL only exists for tests
// (a fake Pipedrive). Ported from the old app (siteProspec-o src/lib/pipedrive.server.ts).

const API_V2 = "https://api.pipedrive.com/api/v2";
const base = () => process.env.PIPEDRIVE_API_URL ?? API_V2;

type Page<T> = { success?: boolean; data?: T; additional_data?: { next_cursor?: string | null } };

async function raw<T>(path: string): Promise<Page<T>> {
  const token = (process.env.PIPEDRIVE_API_TOKEN ?? "").trim();
  if (!token) throw new Error("PIPEDRIVE_API_TOKEN não configurado nesta implantação");
  const res = await fetch(`${base()}${path}`, { headers: { "x-api-token": token, accept: "application/json" } });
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
