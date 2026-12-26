import { query, supabaseRequest } from "@/lib/db";
import { normalizeTag, tagKey } from "@/lib/tagUtils";

export interface SubmissionSummary {
  id: number;
  name: string;
  message: string;
  from: string | null;
  track: string | null;
  track_name: string | null;
  track_artists: string[] | null;
  track_image: string | null;
  tag: string | null;
  tag_key: string | null;
  tags: string[];
}
export type SubmissionDetails = SubmissionSummary & { created_at: string | null };
export interface NewSubmission { name: string; message: string; from: string | null; track: string | null; trackName: string | null; trackArtists: string[]; trackImage: string | null; tags: Array<{ tag: string; key: string }> }
export interface PaginatedSubmissions { items: SubmissionSummary[]; total: number; page: number; page_size: number; total_pages: number }
type RawSubmission = Omit<SubmissionSummary, "tags"> & { created_at?: string | null; submission_tags?: Array<{ tag: string; tag_key: string }> };

function toSummary(row: RawSubmission): SubmissionSummary {
  const tag = normalizeTag(row.tag);
  return { id: Number(row.id), name: row.name ?? "", message: row.message ?? "", from: row.from || null, track: row.track || null,
    track_name: row.track_name ?? null,
    track_artists: row.track_artists ?? [],
    track_image: row.track_image ?? null,
    tag, tag_key: row.tag_key?.toLowerCase() ?? null,
    tags: row.submission_tags?.map((item) => item.tag) ?? (tag ? [tag] : []) };
}

const columns = "id,name,message,from,track,track_name,track_artists,track_image,tag,tag_key,submission_tags(tag,tag_key)";
// New submissions come first, followed by imported stories in source order.
const browseOrder = "import_position.asc.nullsfirst,id.desc";
function tagEmbed(tag?: string | null) {
  const key = tag ? tagKey(normalizeTag(tag) ?? "") : "";
  return key ? { key, select: "submission_tags!inner(tag,tag_key)" } : { key: "", select: "submission_tags(tag,tag_key)" };
}
function pageResult(rows: RawSubmission[], total: number | null, page: number, pageSize: number): PaginatedSubmissions {
  const count = total ?? rows.length;
  return { items: rows.map(toSummary), total: count, page, page_size: pageSize, total_pages: Math.max(1, Math.ceil(count / pageSize)) };
}

export async function listSubmissions(page: number, pageSize: number, tag?: string | null): Promise<PaginatedSubmissions> {
  const embed = tagEmbed(tag);
  const params: Record<string, string | number> = { select: columns.replace("submission_tags(tag,tag_key)", embed.select), order: browseOrder, limit: pageSize, offset: (page - 1) * pageSize };
  if (embed.key) params["submission_tags.tag_key"] = `eq.${embed.key}`;
  const result = await supabaseRequest<RawSubmission[]>(`submissions?${query(params)}`, { prefer: "count=exact" });
  return pageResult(result.data, result.count, page, pageSize);
}

export async function randomSubmissions(limit: number) {
  const { data: rows } = await supabaseRequest<RawSubmission[]>("rpc/random_submissions", { method: "POST", body: { p_limit: limit } });
  const ids = rows.map((row) => row.id);
  if (!ids.length) return [];
  const tags = await supabaseRequest<Array<{ submission_id: number; tag: string }>>(`submission_tags?${query({ select: "submission_id,tag", submission_id: `in.(${ids.join(",")})` })}`);
  const byId = new Map<number, string[]>();
  for (const item of tags.data) byId.set(item.submission_id, [...(byId.get(item.submission_id) ?? []), item.tag]);
  return rows.map((row) => toSummary({ ...row, submission_tags: (byId.get(row.id) ?? []).map((tag) => ({ tag, tag_key: "" })) }));
}

export async function searchSubmissions(search: string, page: number, pageSize: number, tag?: string | null): Promise<PaginatedSubmissions> {
  const escaped = search.replace(/[\\%_*]/g, (value) => `\\${value}`);
  const embed = tagEmbed(tag);
  const params: Record<string, string | number> = { select: columns.replace("submission_tags(tag,tag_key)", embed.select), name: `ilike.*${escaped}*`, order: `message_length.desc,${browseOrder}`, limit: pageSize, offset: (page - 1) * pageSize };
  if (embed.key) params["submission_tags.tag_key"] = `eq.${embed.key}`;
  const result = await supabaseRequest<RawSubmission[]>(`submissions?${query(params)}`, { prefer: "count=exact" });
  return pageResult(result.data, result.count, page, pageSize);
}

export async function getSubmission(id: number): Promise<SubmissionDetails | null> {
  const result = await supabaseRequest<RawSubmission[]>(`submissions?${query({ select: "*,submission_tags(tag,tag_key)", id: `eq.${id}`, limit: 1 })}`);
  const row = result.data[0];
  return row ? { ...toSummary(row), created_at: row.created_at ?? null } : null;
}

// Filter each write by the field it fills so partial lookups and concurrent
// requests can't replace metadata that is already stored.
export async function backfillTrackMetadata(data: { id: string; name: string; artists: string[]; image: string | null }) {
  const fill = (filters: Record<string, string>, body: object) =>
    supabaseRequest(`submissions?${query({ track: `eq.${data.id}`, ...filters })}`, {
      method: "PATCH",
      prefer: "return=minimal",
      body,
    });

  const name = data.name.trim();
  const artists = data.artists.map((artist) => artist.trim()).filter(Boolean);
  const image = data.image?.trim();
  await Promise.all([
    name && fill({ or: '(track_name.is.null,track_name.eq."")' }, { track_name: name }),
    artists.length && fill({ track_artists: "eq.{}" }, { track_artists: artists }),
    image && fill({ or: '(track_image.is.null,track_image.eq."")' }, { track_image: image }),
  ]);
}

export async function createSubmission(data: NewSubmission): Promise<number> {
  const result = await supabaseRequest<Array<{ id: number }>>("submissions", { method: "POST", prefer: "return=representation", body: {
    name: data.name, message: data.message, from: data.from, track: data.track,
    track_name: data.trackName, track_artists: data.trackArtists, track_image: data.trackImage,
    tag: data.tags[0]?.tag ?? null, tag_key: data.tags[0]?.key ?? null,
  } });
  const id = result.data[0]?.id;
  if (!id) throw new Error("Supabase did not return the new story ID");
  if (data.tags.length) await supabaseRequest("submission_tags", { method: "POST", prefer: "resolution=ignore-duplicates,return=minimal", body: data.tags.map((tag) => ({ submission_id: id, tag: tag.tag, tag_key: tag.key })) });
  return id;
}
