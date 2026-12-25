import { randomBytes } from "node:crypto";
import { query, supabaseRequest } from "@/lib/db";

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{22}$/;
export function isValidShareToken(token: string): boolean { return TOKEN_PATTERN.test(token); }

export async function createStoryShare(storyId: number): Promise<string> {
  if (!Number.isInteger(storyId) || storyId < 1) throw new Error("Invalid story ID");
  const token = randomBytes(16).toString("base64url");
  await supabaseRequest("story_shares", { method: "POST", prefer: "return=minimal", body: { token, story_id: storyId } });
  return token;
}

export async function getStoryShareStoryId(token: string): Promise<number | null> {
  if (!isValidShareToken(token)) return null;
  const { data } = await supabaseRequest<Array<{ story_id: number }>>(`story_shares?${query({ select: "story_id", token: `eq.${token}`, limit: 1 })}`);
  const id = Number(data[0]?.story_id);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/** Best-effort analytics; a failed write must not block the redirect. */
export async function recordStoryShareClick(token: string): Promise<void> {
  if (!isValidShareToken(token)) return;
  await supabaseRequest("rpc/record_story_share_click", { method: "POST", body: { p_token: token } });
}
