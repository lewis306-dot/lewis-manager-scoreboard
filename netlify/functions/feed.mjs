import { getStore } from "@netlify/blobs";
import { hasAccess } from "../lib/manager-access.mjs";

// GET with header x-view-token (earned at unlock) -> the stored scoreboard snapshot JSON.
export default async (req) => {
  if (!hasAccess(req)) return new Response("Unauthorized", { status: 401, headers: { "cache-control": "no-store" } });
  const store = getStore("lewis-manager-board");
  let feed = null;
  try { feed = await store.get("feed", { type: "json" }); }
  catch { return new Response("Feed unavailable", { status: 502, headers: { "cache-control": "no-store" } }); }
  if (!feed) return new Response("No data yet", { status: 404, headers: { "cache-control": "no-store" } });
  return Response.json(feed, { headers: { "cache-control": "no-store" } });
};
