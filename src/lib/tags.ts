import { query, supabaseRequest } from "@/lib/db";
import { normalizeTag, tagKey } from "@/lib/tagUtils";

export class TagStorageUnavailableError extends Error {
  constructor() { super("Group tags are not available until the Supabase migration is applied."); this.name = "TagStorageUnavailableError"; }
}
export type TagSuggestion = { key: string; tag: string; count: number };

export async function listPopularTags(limit = 8, search?: string): Promise<TagSuggestion[]> {
  const result = await supabaseRequest<TagSuggestion[]>("rpc/popular_tags", { method: "POST", body: { p_limit: Math.max(1, Math.min(20, limit)), p_query: search ? normalizeTag(search) : null } });
  return result.data;
}

export async function resolveTag(display: string, key = tagKey(display)) {
  const result = await supabaseRequest<Array<{ tag: string }>>(`submission_tags?${query({ select: "tag", tag_key: `eq.${key}`, order: "tag.asc", limit: 1 })}`);
  return { tag: normalizeTag(result.data[0]?.tag) ?? display, key };
}
