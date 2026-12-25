import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const inputPath = resolve("data/notes_import.csv");
const resultsPath = resolve("data/song_lookup_results.csv");
const reviewPath = resolve("data/unresolved_song_lookups.csv");
const timeoutMs = 8000;
const maxAttempts = 2;

function loadDotEnv(text) {
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^\s*(SPOTIFY_CLIENT_ID|SPOTIFY_CLIENT_SECRET)\s*=\s*(.*)\s*$/);
    if (!match || process.env[match[1]]) continue;
    process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, "");
  }
}
function parseCsv(text) {
  const rows = []; let row = []; let cell = ""; let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted && ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
    else if (ch === '"') quoted = !quoted;
    else if (!quoted && ch === ",") { row.push(cell); cell = ""; }
    else if (!quoted && (ch === "\n" || ch === "\r")) { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cell); if (row.some(Boolean)) rows.push(row); row = []; cell = ""; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [header, ...values] = rows;
  return values.map((values) => Object.fromEntries(header.map((key, i) => [key, values[i] ?? ""])));
}
function csvCell(value) { const text = String(value ?? ""); return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text; }
function toCsv(rows, header) { return `${header.join(",")}\n${rows.map((row) => header.map((key) => csvCell(row[key])).join(",")).join("\n")}\n`; }
const normalize = (s) => String(s ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
async function request(url, init = {}) {
  let lastError;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), timeoutMs);
    try { const response = await fetch(url, { ...init, signal: controller.signal }); if (!response.ok) throw new Error(`HTTP ${response.status}`); return await response.json(); }
    catch (error) { lastError = error; }
    finally { clearTimeout(timer); }
  }
  throw lastError;
}

try { loadDotEnv(await readFile(resolve(".env"), "utf8")); } catch {}
try { loadDotEnv(await readFile(resolve(".env.local"), "utf8")); } catch {}
const clientId = process.env.SPOTIFY_CLIENT_ID;
const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;
let rows = parseCsv(await readFile(inputPath, "utf8"));
const excludedTest = rows.filter((row) => /\b(?:test|testing|try|trying)\b/i.test(row.message ?? ""));
const excludedNoMessage = rows.filter((row) => !String(row.message ?? "").trim());
rows = rows.filter((row) => String(row.message ?? "").trim() && !/\b(?:test|testing|try|trying)\b/i.test(row.message ?? ""));
for (const row of rows) for (const field of ["name", "from", "tag", "tag_key"]) if (!String(row[field] ?? "").trim()) row[field] = "";
const unique = new Map();
for (const row of rows) {
  const title = row.song_title?.trim(); if (!title) continue;
  const artist = row.song_artist?.trim() === "Artist unavailable" ? "" : row.song_artist?.trim() ?? "";
  unique.set(`${normalize(title)}|${normalize(artist)}`, { title, artist });
}
const results = [];
let token = "";
let tokenFailure = "Spotify credentials unavailable";
if (clientId && clientSecret) {
  try {
    const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), timeoutMs);
    const response = await fetch("https://accounts.spotify.com/api/token", { method: "POST", signal: controller.signal, headers: { Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`, "Content-Type": "application/x-www-form-urlencoded" }, body: "grant_type=client_credentials" });
    clearTimeout(timer); if (response.ok) token = (await response.json()).access_token ?? ""; else tokenFailure = `Spotify token request failed (HTTP ${response.status})`;
  } catch (error) { tokenFailure = error?.name === "AbortError" ? "Spotify token request timed out" : "Spotify token request failed due to network error"; }
}
for (const song of unique.values()) {
  const result = { ...song, spotify_id: "", canonical_title: "", canonical_artist: "", url: "", status: "unresolved", reason: tokenFailure };
  if (token) {
    try {
      const q = encodeURIComponent(`${song.title} ${song.artist}`.trim());
      const data = await request(`https://api.spotify.com/v1/search?q=${q}&type=track&limit=10&market=PH`, { headers: { Authorization: `Bearer ${token}` } });
      const tracks = data.tracks?.items ?? [];
      const matches = tracks.filter((track) => normalize(track.name) === normalize(song.title) && (!song.artist || track.artists.some((artist) => normalize(artist.name) === normalize(song.artist))));
      if (matches.length === 1) {
        const match = matches[0]; result.spotify_id = match.id; result.canonical_title = match.name; result.canonical_artist = match.artists.map((artist) => artist.name).join(", "); result.url = match.external_urls?.spotify ?? `https://open.spotify.com/track/${match.id}`; result.status = "matched"; result.reason = "";
      } else if (matches.length > 1) { result.status = "ambiguous"; result.reason = `Multiple exact title${song.artist ? " and artist" : ""} matches`; }
      else result.reason = "No unique exact title/artist match";
    } catch (error) { result.reason = error?.name === "AbortError" ? "Spotify request timed out" : `Spotify lookup failed: ${error.message}`; }
  }
  results.push(result);
}
const bySong = new Map(results.map((r) => [`${normalize(r.title)}|${normalize(r.artist)}`, r]));
for (const row of rows) {
  const result = bySong.get(`${normalize(row.song_title)}|${normalize(row.song_artist === "Artist unavailable" ? "" : row.song_artist)}`);
  row.track = result?.status === "matched" ? result.spotify_id : "";
}
await writeFile(inputPath, toCsv(rows, Object.keys(rows[0] ?? {})), "utf8");
const fields = ["title", "artist", "spotify_id", "canonical_title", "canonical_artist", "url", "status", "reason"];
await writeFile(resultsPath, toCsv(results, fields), "utf8");
await writeFile(reviewPath, toCsv(results.filter((r) => r.status !== "matched"), fields), "utf8");
console.log(`Included ${rows.length} notes; excluded ${excludedTest.length} test/trial notes and ${excludedNoMessage.length} empty notes. Looked up ${results.length} distinct songs; ${results.filter((r) => r.status === "matched").length} matched; ${results.filter((r) => r.status !== "matched").length} need review.`);
