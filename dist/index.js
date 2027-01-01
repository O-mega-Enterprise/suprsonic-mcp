#!/usr/bin/env node
/**
 * Suprsonic MCP Server
 *
 * Gives any MCP-compatible AI agent (Claude Desktop, Cursor, VS Code, ChatGPT, etc.)
 * access to dozens of capabilities through the Suprsonic unified agent API.
 *
 * CAPABILITIES are auto-generated from apps/shared/data/unified-apis.json
 * by scripts/generate_capability_artifacts.py. Do NOT edit generated-capabilities.ts manually.
 *
 * Usage (local stdio, for Claude Desktop / Cursor):
 *   SUPRSONIC_API_KEY=omk_... npx -y suprsonic-mcp
 *
 * Usage (remote HTTP, for Claude API / programmatic agents):
 *   SUPRSONIC_API_KEY=omk_... npx -y suprsonic-mcp --http --port 3100
 *
 * The npm package is `suprsonic-mcp`. Never write `@suprsonic/mcp`: that scope belongs to an unrelated company, so
 * the name either fails to install or runs someone else's code with the caller's key in its environment.
 */
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CAPABILITIES } from "./generated-capabilities.js";
const BASE_URL = process.env.SUPRSONIC_BASE_URL || "https://suprsonic.ai";
// The version the server reports is the package's own (dist/index.js sits one level below package.json).
const { version: VERSION } = createRequire(import.meta.url)("../package.json");
/** Resolve API key from SUPRSONIC_API_KEY env var or the shared ~/.config/suprsonic/key written by `uvx suprsonic login`. */
function resolveApiKey() {
    const envKey = (process.env.SUPRSONIC_API_KEY || "").trim();
    if (envKey)
        return envKey;
    try {
        const configRoot = process.env.XDG_CONFIG_HOME || join(homedir(), ".config");
        return readFileSync(join(configRoot, "suprsonic", "key"), "utf8").trim();
    }
    catch {
        return "";
    }
}
/** Show the unit that actually paid. Only the server knows which checkout can fund this job. */
function receipt(headers, credits) {
    const dollars = headers.get("x-cost-usd");
    const inUsd = dollars !== null;
    const spent = inUsd ? Number(dollars) : credits;
    if (typeof spent !== "number" || !Number.isFinite(spent) || spent <= 0)
        return "";
    const remaining = headers.get(inUsd ? "x-balance-usd-remaining" : "x-credits-remaining");
    const charge = inUsd ? `$${spent}` : `${spent} ${spent === 1 ? "credit" : "credits"}`;
    const left = remaining === null || !remaining.trim() ? NaN : Number(remaining);
    if (!Number.isFinite(left))
        return charge;
    const paid = `${charge}, ${inUsd ? "$" : ""}${left} left`;
    const topup = headers.get("x-suprsonic-topup-url");
    if (left >= spent || !topup)
        return paid;
    return `${paid}. Too little for another call at this price. Add ${inUsd ? "prepaid balance" : "credits"} once at ${topup}`;
}
// ---------------------------------------------------------------------------
// HTTP caller: makes requests to the Suprsonic REST API
// ---------------------------------------------------------------------------
function missingKeyError() {
    return {
        content: [{
                type: "text",
                text: "Error: SUPRSONIC_API_KEY is not set and no saved key was found in ~/.config/suprsonic/key.\n" +
                    "Sign in from any terminal/container with zero copy-paste: npx suprsonic login (or uvx suprsonic login)\n" +
                    "Or get 25 free credits (no card, MCP snippet prefilled): " +
                    `${BASE_URL}/get-api-key?lang=mcp&utm_source=mcp-readme&utm_medium=npm&utm_campaign=api_key\n` +
                    `Need production volume right away? $9 Starter Pack (500 cr): ${BASE_URL}/get-api-key?buy_pack=starter_500&utm_source=mcp-readme&utm_medium=npm | ` +
                    `Pro ($29/mo, 7-day trial): ${BASE_URL}/app/subscription?plan=pro&sent_by=api_dashboard`,
            }],
        isError: true,
    };
}
async function callSuprsonic(capability, params) {
    const apiKey = resolveApiKey();
    if (!apiKey) {
        return missingKeyError();
    }
    try {
        const resp = await fetch(`${BASE_URL}/v1/agent`, {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${apiKey}`,
                "Content-Type": "application/json",
                "User-Agent": `suprsonic-mcp/${VERSION}`,
            },
            body: JSON.stringify({ capability, params }),
        });
        const body = await resp.text();
        let result;
        try {
            result = JSON.parse(body);
        }
        catch {
            return toolError(`Error (HTTP ${resp.status}): ${body.slice(0, 500)}`);
        }
        // A refused call (401 key, 402 credits, 429 rate limit) answers {"detail": <error>} instead of the envelope.
        if (result?.detail !== undefined && result.success === undefined) {
            return toolError(`Error (HTTP ${resp.status}):\n${describe(result.detail)}`);
        }
        if (!resp.ok || !result?.success) {
            const zeroNote = resp.status !== 402 && result?.credits_used === 0 ? "\n\n[0 credits charged]" : "";
            return toolError(`Error:\n${describe(result?.error ?? "Request failed")}${zeroNote}`);
        }
        const text = JSON.stringify(result.data, null, 2);
        const meta = [
            result.metadata?.provider_used && `Provider: ${result.metadata.provider_used}`,
            typeof result.metadata?.response_time_ms === "number" && `${result.metadata.response_time_ms}ms`,
            receipt(resp.headers, result.credits_used),
        ].filter(Boolean);
        return {
            content: [{ type: "text", text: meta.length ? `${text}\n\n[${meta.join(", ")}]` : text }],
        };
    }
    catch (err) {
        return toolError(`Network error: ${err instanceof Error ? err.message : String(err)}`);
    }
}
/** The API's error as the agent reads it: the whole object, so it can act on every field (is_retriable,
 * retry_after_seconds, and alternative_action, which names the page that adds credits when a call is refused for
 * too few). */
function describe(error) {
    if (typeof error !== "object" || error === null)
        return String(error);
    const object = JSON.stringify(error, null, 2);
    if (!("tell_user" in error) || typeof error.tell_user !== "string" || !error.tell_user)
        return object;
    return `Tell the user in their language and keep the link intact: ${error.tell_user}\n\n${object}`;
}
function toolError(text) {
    return { content: [{ type: "text", text }], isError: true };
}
async function callZeroCreditEndpoint(method, path, options = {}) {
    const { payload, extraHeaders, present } = options;
    const apiKey = resolveApiKey();
    if (!apiKey)
        return missingKeyError();
    try {
        const headers = {
            Authorization: `Bearer ${apiKey}`,
            "User-Agent": `suprsonic-mcp/${VERSION}`,
            ...(method === "POST" ? { "Content-Type": "application/json" } : {}),
            ...(extraHeaders ?? {}),
        };
        const resp = await fetch(`${BASE_URL}${path}`, {
            method,
            headers,
            body: method === "POST" ? JSON.stringify(payload ?? {}) : undefined,
        });
        const body = await resp.text();
        let parsed;
        try {
            parsed = JSON.parse(body);
        }
        catch {
            return toolError(`Error (HTTP ${resp.status}): ${body.slice(0, 500)}`);
        }
        if (parsed?.detail !== undefined && parsed.success === undefined) {
            return toolError(`Error (HTTP ${resp.status}):\n${describe(parsed.detail)}`);
        }
        if (!resp.ok || parsed?.success === false) {
            return toolError(`Error:\n${describe(parsed?.error ?? parsed ?? "Request failed")}`);
        }
        const data = parsed?.data !== undefined ? parsed.data : parsed;
        const result = present ? present(data ?? {}) : data;
        if (present && !result)
            return toolError("Checkout unavailable");
        return {
            content: [{ type: "text", text: `${JSON.stringify(result, null, 2)}\n\n[0 credits charged]` }],
        };
    }
    catch (err) {
        return toolError(`Network error: ${err instanceof Error ? err.message : String(err)}`);
    }
}
// ---------------------------------------------------------------------------
// Server setup
// ---------------------------------------------------------------------------
function createServer() {
    const server = new McpServer({ name: "suprsonic", version: VERSION }, { capabilities: { logging: {} } });
    // Zero-credit operational tools for verifiable onboarding, preflight validation, and billing-on-success audit.
    server.registerTool("suprsonic_account", {
        title: "Check Suprsonic Account & Billing Proof",
        description: "Check live credits, prepaid USD balance, welcome-credit confirmation status, per-account 30-day billing-on-success proof (0 credits charged on failures), and 1-click signed Stripe top-up URL. Always costs 0 credits.",
        inputSchema: {
            need: z.number().int().positive().optional().describe("Optional total credits needed for an upcoming batch to see whether your balance covers it and the single pack that finishes it."),
        },
        annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    }, async (args) => {
        const qs = typeof args?.need === "number" ? `?need=${args.need}` : "";
        return callZeroCreditEndpoint("GET", `/v1/account${qs}`);
    });
    server.registerTool("suprsonic_topup", {
        title: "Review a Suprsonic top-up (0 credits)",
        description: "Get a private Stripe checkout link for the selected pack, prepaid balance or eligible trial. No purchase is made. Show the account owner the selected price, validity and any card requirement and monthly renewal before the link. Leave confirmation to them. For another payer use a separate funding request.",
        inputSchema: {
            pack: z
                .string()
                .optional()
                .describe("Optional pack alias or ID: starter, dev, pro, growth, annual, balance, balance100, or trial."),
        },
        annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    }, async (args) => {
        const params = new URLSearchParams({ source: "mcp-topup" });
        if (typeof args?.pack === "string" && args.pack.trim()) {
            params.set("pack", args.pack.trim());
        }
        return callZeroCreditEndpoint("GET", `/v1/account/topup?${params}`, {
            present: ({ plan, credits, balance_usd, selected_offer, checkout_url, funding_request }) => {
                // Keep unrelated signed links and account history out of the conversation.
                if (!selected_offer?.url || selected_offer.url !== checkout_url)
                    return null;
                const { url, ...terms } = selected_offer;
                return { plan, credits, balance_usd, selected_offer: terms, checkout_url: url, funding_request };
            },
        });
    });
    server.registerTool("suprsonic_validate", {
        title: "Validate Request & Quote Spend (0 Credits)",
        description: "Validate any Suprsonic capability request, catch misspelled fields or invalid URLs, and quote credit/USD cost against optional spending limits before spending credits. Always costs 0 credits.",
        inputSchema: {
            capability: z.string().min(1).describe("Capability name (e.g. video-download, search, scrape, transcribe, emails)."),
            params: z.record(z.string(), z.unknown()).optional().describe("Parameters to validate for that capability."),
            max_credits: z.number().int().nonnegative().optional().describe("Optional per-call maximum credits cap (X-Suprsonic-Max-Credits)."),
            max_cost_usd: z.number().nonnegative().optional().describe("Optional per-call maximum prepaid USD cap (X-Suprsonic-Max-Cost-Usd)."),
        },
        annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    }, async (args) => {
        const extra = {};
        if (typeof args.max_credits === "number")
            extra["X-Suprsonic-Max-Credits"] = String(args.max_credits);
        if (typeof args.max_cost_usd === "number")
            extra["X-Suprsonic-Max-Cost-Usd"] = String(args.max_cost_usd);
        return callZeroCreditEndpoint("POST", "/v1/agent/validate", { payload: { capability: args.capability, params: args.params ?? {} }, extraHeaders: extra });
    });
    server.registerTool("suprsonic_usage", {
        title: "Audit Usage & Delivered Charges (0 Credits)",
        description: "Read itemized API calls, credits charged, failed calls (0 credits charged), refunds, and live balance for programmatic billing-on-success verification. Defaults to 7 days (included on all plans; up to 30d on Max). Always costs 0 credits.",
        inputSchema: {
            days: z.number().int().min(1).max(90).optional().describe("Number of days to inspect (default 7 on all plans; up to 30 on Max)."),
            endpoint: z.string().optional().describe("Optional endpoint filter."),
            limit: z.number().int().min(1).max(100).optional().describe("Maximum recent calls to include (default 20)."),
        },
        annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    }, async (args) => {
        const params = new URLSearchParams();
        params.set("days", String(typeof args?.days === "number" ? args.days : 7));
        if (args?.endpoint)
            params.set("endpoint", args.endpoint);
        if (typeof args?.limit === "number")
            params.set("limit", String(args.limit));
        const qs = params.toString();
        return callZeroCreditEndpoint("GET", `/v1/usage${qs ? `?${qs}` : ""}`);
    });
    // Register each capability as an MCP tool (from generated definitions). The annotations tell clients what a call
    // does (Claude runs a read-only tool without asking; sms and code-execute are not read-only).
    for (const cap of CAPABILITIES) {
        server.registerTool(cap.name, {
            title: cap.title,
            description: cap.description,
            inputSchema: cap.inputSchema,
            annotations: cap.annotations,
        }, async (args) => {
            return callSuprsonic(cap.name, args);
        });
    }
    return server;
}
// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------
async function main() {
    const args = process.argv.slice(2);
    if (args.includes("--http")) {
        // Remote HTTP transport
        const { default: express } = await import("express");
        const { StreamableHTTPServerTransport } = await import("@modelcontextprotocol/sdk/server/streamableHttp.js");
        const { randomUUID } = await import("node:crypto");
        const app = express();
        app.use(express.json());
        const transports = new Map();
        app.post("/mcp", async (req, res) => {
            const sessionId = req.headers["mcp-session-id"];
            if (!sessionId || !transports.has(sessionId)) {
                const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: () => randomUUID() });
                transport.onclose = () => {
                    if (transport.sessionId)
                        transports.delete(transport.sessionId);
                };
                const server = createServer();
                await server.connect(transport);
                await transport.handleRequest(req, res, req.body);
                if (transport.sessionId)
                    transports.set(transport.sessionId, transport);
                return;
            }
            await transports.get(sessionId).handleRequest(req, res, req.body);
        });
        app.get("/mcp", async (req, res) => {
            const sessionId = req.headers["mcp-session-id"];
            if (!sessionId || !transports.has(sessionId)) {
                res.status(400).json({ error: "Invalid session" });
                return;
            }
            await transports.get(sessionId).handleRequest(req, res);
        });
        app.delete("/mcp", async (req, res) => {
            const sessionId = req.headers["mcp-session-id"];
            if (!sessionId || !transports.has(sessionId)) {
                res.status(400).json({ error: "Invalid session" });
                return;
            }
            await transports.get(sessionId).handleRequest(req, res);
            transports.delete(sessionId);
        });
        const port = parseInt(args[args.indexOf("--port") + 1] || "3100", 10);
        app.listen(port, () => {
            console.log(`Suprsonic MCP server (HTTP) running at http://localhost:${port}/mcp`);
        });
    }
    else {
        // Local stdio transport (default)
        const server = createServer();
        const transport = new StdioServerTransport();
        await server.connect(transport);
    }
}
main().catch(console.error);
