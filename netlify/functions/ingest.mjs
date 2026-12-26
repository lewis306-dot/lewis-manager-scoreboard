import { getStore } from "@netlify/blobs";
import { same, json } from "../lib/auth.mjs";
import { forgetOldTries } from "../lib/manager-access.mjs";

// POST the scoreboard snapshot { period, sample, stores?, managers, finance, chargebacks, banks, daily }
// with header x-ingest-token. The snapshot replaces the stored feed whole — the board renders exactly this shape.
// Token model (Dec 26, 2026): the live token is stored in Blobs and read fresh on every request; the
// MANAGER_INGEST_TOKEN env var is the master token — always accepted, and presenting it together with an
// x-set-ingest-token header rotates the live token with no redeploy. 401s report token lengths only.
export default async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
  const master = process.env.MANAGER_INGEST_TOKEN || "";
  const data = getStore("lewis-manager-board");
  let live = "";
  try { live = (await data.get("ingest-token")) || ""; } catch {}
  const sent = req.headers.get("x-ingest-token") || "";
  const isMaster = same(sent, master);
  if (!isMaster && !same(sent, live))
    return json({ error: "Unauthorized.", sentLength: sent.trim().length, expectedLength: (live || master).trim().length }, 401);

  const rotate = req.headers.get("x-set-ingest-token");
  if (isMaster && rotate) {
    await data.set("ingest-token", rotate.trim());
    return json({ ok: true, tokenUpdated: true });
  }

  let payload;
  try { payload = await req.json(); } catch { return json({ error: "Bad JSON." }, 400); }
  if (!payload || typeof payload !== "object" || !Array.isArray(payload.managers) || !Array.isArray(payload.finance))
    return json({ error: "Expected a snapshot with managers and finance arrays." }, 400);

  payload.generatedAt = new Date().toISOString();
  await data.setJSON("feed", payload);
  try { await forgetOldTries(); } catch {}
  return json({ ok: true, period: payload.period || "", managers: payload.managers.length, finance: payload.finance.length });
};
