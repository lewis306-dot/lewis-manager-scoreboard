import { createHash, createHmac, randomUUID } from "node:crypto";
import { getStore } from "@netlify/blobs";
import { same } from "./auth.mjs";

// Access to the Lewis Manager Scoreboard: a 5-digit password (MANAGER_PIN), typed once per browser.
// The right password earns a long token that the browser keeps; the password itself is never stored there.
// Changing MANAGER_PIN makes every browser ask again.
export const LIMITS = { perAddress: 10, minutes: 15, perDay: 100 };

export const managerPin = () => (/^\d{5}$/.test(process.env.MANAGER_PIN || "") ? process.env.MANAGER_PIN : "");
const secret = () => process.env.MANAGER_INGEST_TOKEN || "";
export const configured = () => Boolean(managerPin() && secret());
export const viewToken = () => createHmac("sha256", secret()).update("lewis-manager-view:" + managerPin()).digest("hex");
export const hasAccess = (req) => configured() && same(req.headers.get("x-view-token"), viewToken());

const tries = () => getStore({ name: "lewis-manager-access", consistency: "strong" });
const today = () => new Date().toISOString().slice(0, 10);

// Each try is written down before the password is checked, so firing many at once can't slip past the limit.
// Correct entries are erased again and don't count.
export async function startTry(ip) {
  const store = tries();
  const who = createHash("sha256").update(secret() + (ip || "unknown")).digest("hex").slice(0, 16);
  const key = `try/${today()}/${who}/${Date.now()}-${randomUUID().slice(0, 8)}`;
  await store.set(key, "1");
  const { blobs } = await store.list({ prefix: `try/${today()}/` });
  const since = Date.now() - LIMITS.minutes * 60000;
  const mine = blobs.filter((b) => b.key.split("/")[2] === who && Number(b.key.split("/")[3].split("-")[0]) >= since);
  const blocked = blobs.length > LIMITS.perDay ? "day" : mine.length > LIMITS.perAddress ? "address" : "";
  if (blocked) await store.delete(key);              // refused without being checked, so it isn't a guess
  return { blocked, clear: () => store.delete(key) };
}

export async function forgetOldTries() {
  const store = tries();
  const { blobs } = await store.list({ prefix: "try/" });
  await Promise.all(blobs.filter((b) => b.key.split("/")[1] < today()).map((b) => store.delete(b.key)));
}
