import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { parseBankSms } from "./bankSms";

const http = httpRouter();
http.route({
  path: "/shortcuts/transaction",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const json = (body: unknown, status: number) => new Response(JSON.stringify(body), {
      status, headers: { "content-type": "application/json", "access-control-allow-origin": "*" },
    });
    const authorization = request.headers.get("authorization") ?? "";
    const match = /^Bearer ([A-Za-z0-9_-]{40,})$/.exec(authorization);
    if (!match) return json({ error: "Provide Authorization: Bearer <secret>" }, 401);
    let body: unknown;
    try { body = await request.json(); } catch { return json({ error: "Request body must be valid JSON" }, 400); }
    if (!body || typeof body !== "object" || Array.isArray(body)) return json({ error: "Request body must be a JSON object" }, 400);
    const input = body as Record<string, unknown>;
    const requiredStrings = ["organizationId", "accountId", "kind", "date", "reference"] as const;
    for (const field of requiredStrings) if (typeof input[field] !== "string") return json({ error: `${field} must be a string` }, 400);
    if (typeof input.description !== "string" && typeof input.scripture !== "string") return json({ error: "description must be a string" }, 400);
    if (input.category !== undefined && typeof input.category !== "string") return json({ error: "category must be a string" }, 400);
    if (typeof input.amount !== "number") return json({ error: "amount must be a number" }, 400);
    if (input.kind !== "income" && input.kind !== "expense") return json({ error: "kind must be income or expense" }, 400);
    try {
      const userId = await ctx.runQuery(internal.shortcuts.authenticate, { secret: match[1] });
      if (!userId) return json({ error: "Invalid Shortcut key" }, 401);
      const entryId = await ctx.runMutation(internal.shortcuts.record, {
        userId,
        organizationId: input.organizationId as never,
        accountId: input.accountId as never,
        kind: input.kind,
        amount: input.amount,
        date: input.date as string,
        description: (input.description as string | undefined) ?? input.scripture as string,
        reference: input.reference as string,
        category: (input.category as string | undefined) ?? "Scripture SMS",
      });
      return json({ ok: true, entryId }, 201);
    } catch (error) {
      return json({ error: error instanceof Error ? error.message : "Could not record transaction" }, 400);
    }
  }),
});
http.route({
  path: "/shortcuts/bank-sms",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const json = (body: unknown, status: number) => new Response(JSON.stringify(body), {
      status, headers: { "content-type": "application/json", "access-control-allow-origin": "*" },
    });
    const authorization = request.headers.get("authorization") ?? "";
    const match = /^Bearer ([A-Za-z0-9_-]{40,})$/.exec(authorization);
    if (!match) return json({ error: "Provide Authorization: Bearer <secret>" }, 401);
    let body: unknown;
    try { body = await request.json(); } catch { return json({ error: "Request body must be valid JSON" }, 400); }
    if (!body || typeof body !== "object" || Array.isArray(body)) return json({ error: "Request body must be a JSON object" }, 400);
    const input = body as Record<string, unknown>;
    if (typeof input.organizationId !== "string" || typeof input.accountId !== "string" || typeof input.message !== "string")
      return json({ error: "organizationId, accountId and message are required strings" }, 400);
    if (input.category !== undefined && typeof input.category !== "string") return json({ error: "category must be a string" }, 400);
    try {
      const parsed = parseBankSms(input.message);
      const userId = await ctx.runQuery(internal.shortcuts.authenticate, { secret: match[1] });
      if (!userId) return json({ error: "Invalid Shortcut key" }, 401);
      const messageHash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input.message));
      const reference = `SMS-${Array.from(new Uint8Array(messageHash), byte => byte.toString(16).padStart(2, "0")).join("")}`;
      const entryId = await ctx.runMutation(internal.shortcuts.record, {
        userId,
        organizationId: input.organizationId as never,
        accountId: input.accountId as never,
        kind: parsed.kind,
        amount: parsed.amount,
        date: parsed.date,
        description: parsed.description,
        reference,
        category: (input.category as string | undefined) ?? "Bank SMS",
      });
      return json({ ok: true, entryId, kind: parsed.kind, amount: parsed.amount, date: parsed.date, description: parsed.description }, 201);
    } catch (error) {
      return json({ error: error instanceof Error ? error.message : "Could not record transaction" }, 400);
    }
  }),
});
const corsPreflight = httpAction(async () => new Response(null, {
  status: 204,
  headers: { "access-control-allow-origin": "*", "access-control-allow-methods": "POST, OPTIONS", "access-control-allow-headers": "authorization, content-type" },
}));
http.route({ path: "/shortcuts/transaction", method: "OPTIONS", handler: corsPreflight });
http.route({ path: "/shortcuts/bank-sms", method: "OPTIONS", handler: corsPreflight });

export default http;
