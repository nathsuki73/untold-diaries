type RequestOptions = {
  method?: "GET" | "POST" | "PATCH";
  body?: unknown;
  prefer?: string;
  range?: string;
};

function supabaseConfig() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url) throw new Error("SUPABASE_URL is not set");
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
  return { url: url.replace(/\/$/, ""), key };
}

/** Server-only PostgREST access. Never expose the service role key to the browser. */
export async function supabaseRequest<T>(path: string, options: RequestOptions = {}): Promise<{ data: T; count: number | null }> {
  const { url, key } = supabaseConfig();
  const headers = new Headers({
    apikey: key,
    Authorization: `Bearer ${key}`,
    Accept: "application/json",
  });
  if (options.body !== undefined) headers.set("Content-Type", "application/json");
  if (options.prefer) headers.set("Prefer", options.prefer);
  if (options.range) headers.set("Range", options.range);

  const response = await fetch(`${url}/rest/v1/${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    cache: "no-store",
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`Supabase request failed (${response.status}): ${text.slice(0, 300)}`);
  const data = (text ? JSON.parse(text) : null) as T;
  const contentRange = response.headers.get("content-range");
  const total = contentRange?.split("/")[1];
  return { data, count: total && total !== "*" ? Number(total) : null };
}

export function query(params: Record<string, string | number>) {
  return new URLSearchParams(Object.entries(params).map(([key, value]) => [key, String(value)])).toString();
}
