import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const credits = "https://suprsonic.ai/api/subscription/pack-pay/test-credits";
const dollars = "https://suprsonic.ai/api/subscription/pack-pay/test-dollars";

test("the installed server relays the refill for the job that ran", async t => {
  let reply, received;
  const api = createServer(async (req, res) => {
    let body = "";
    for await (const chunk of req) body += chunk;
    assert.equal(req.url, "/v1/agent");
    received = JSON.parse(body);
    assert.equal(received.capability, reply.tool);
    res.writeHead(reply.status, { "content-type": "application/json", ...reply.headers });
    res.end(JSON.stringify(reply.body));
  });
  api.listen(0, "127.0.0.1");
  await once(api, "listening");
  t.after(() => api.close());
  const client = new Client({ name: "test", version: "1" });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({
    command: process.execPath,
    args: [fileURLToPath(new URL("../dist/index.js", import.meta.url))],
    env: { SUPRSONIC_API_KEY: "omk_test", SUPRSONIC_BASE_URL: `http://127.0.0.1:${api.address().port}` },
  }));

  async function run(tool, headers, body, status = 200, params = { url: "https://example.com/lecture" }) {
    reply = { tool, headers, body, status };
    const result = await client.callTool({ name: tool, arguments: params });
    assert.equal(Boolean(result.isError), status !== 200);
    return result.content[0].text;
  }

  const download = (await client.listTools()).tools.find(tool => tool.name === "video-download");
  assert.equal(download.inputSchema.properties.background.type, "boolean");
  assert.ok(!download.inputSchema.required?.includes("background"));
  const job_id = "vdl_example";
  const start = { url: "https://example.com/lecture", format: "m4a", background: true };
  const pending = { success: true, data: { job_id, status: "processing", retry_after_seconds: 10 }, credits_used: 0 };
  const text = await run("video-download", {}, pending, 200, start);
  assert.deepEqual(received.params, { quality: "720", ...start });
  assert.ok(text.includes(job_id) && text.includes("retry_after_seconds"));
  const check = { job_id, background: true };
  const done = { success: true, data: { job_id, status: "done", download_url: "https://example.com/audio" }, credits_used: 2 };
  assert.ok((await run("video-download", {}, done, 200, check)).includes(done.data.download_url));
  assert.deepEqual(received.params, { format: "mp4", quality: "720", ...check });

  // Include legacy extra headers to cover deployments where the old API is still serving.
  const offer = {
    "X-Suprsonic-Topup-Url": credits,
    "X-Suprsonic-Volume-Url": dollars,
    "X-Suprsonic-Annual-Pass-Url": "https://suprsonic.ai/test-annual",
  };
  const saved = { success: true, data: { title: "Lecture" }, credits_used: 3 };
  for (const left of [0, 2, 3, 25]) {
    const text = await run("video-download", { ...offer, "X-Credits-Remaining": left }, saved);
    assert.ok(text.includes("Lecture") && text.includes(`3 credits, ${left} left`));
    assert.equal(text.includes(credits), left < 3);
    assert.ok(!text.includes(dollars) && !text.includes("test-annual"));
  }
  for (const left of [0, 0.001, 0.05]) {
    const text = await run("scrape", {
      "X-Cost-Usd": "0.001", "X-Balance-Usd-Remaining": left, "X-Suprsonic-Topup-Url": dollars,
    }, { success: true, data: { text: "Lecture" }, credits_used: 0 });
    assert.ok(text.includes(`$0.001, $${left} left`) && !text.includes("credits"));
    assert.equal(text.includes(dollars), left < 0.001);
  }
  assert.ok(!(await run("video-download", offer, saved)).includes(credits));
  assert.ok(!(await run("video-download", offer, { ...saved, credits_used: 0 })).includes(credits));
  const refusal = { tell_user: `Buy 500 credits once at ${credits}`, payment_url: credits, is_retriable: false };
  for (const body of [{ success: false, error: refusal }, { detail: refusal }]) {
    const text = await run("video-download", offer, body, 402);
    assert.ok(text.includes(refusal.tell_user) && text.includes('"is_retriable": false'));
    assert.ok(!text.includes(dollars) && !text.includes("trial"));
  }
});

test("zero-credit operational tools expose account billing proof, preflight validate, and usage audit", async t => {
  const seen = [];
  const api = createServer(async (req, res) => {
    let body = "";
    for await (const chunk of req) body += chunk;
    seen.push({ method: req.method, url: req.url, headers: req.headers, body: body ? JSON.parse(body) : null });
    res.writeHead(200, { "content-type": "application/json" });
    if (req.url?.startsWith("/v1/account/topup")) {
      res.end(JSON.stringify({
        success: true,
        data: {
          plan: "Free",
          credits: 20,
          recommended: "starter_500",
          checkout_url: credits,
          selected_offer: { id: "starter_500", alias: "starter", credits: 500, price_usd: 9, url: credits },
          offers: [{ id: "starter_500", alias: "starter", credits: 500, price_usd: 9, url: credits }, { id: "other", url: "private-alternative" }],
        },
        credits_used: 0,
      }));
      return;
    }
    if (req.url?.startsWith("/v1/account")) {
      res.end(JSON.stringify({
        success: true,
        data: {
          email: "dev@example.com",
          plan: "Free",
          credits: 4,
          balance_usd: 0,
          billing_proof: { window_days: 30, calls_succeeded: 12, calls_failed: 3, credits_charged: 21, failed_credits_charged: 0 },
          topup_url: credits,
        },
        credits_used: 0,
      }));
      return;
    }
    if (req.url === "/v1/agent/validate") {
      res.end(JSON.stringify({
        success: true,
        data: { valid: true, funding: { status: "covered", estimated_credits: 3 } },
        credits_used: 0,
      }));
      return;
    }
    if (req.url?.startsWith("/v1/usage")) {
      res.end(JSON.stringify({
        success: true,
        data: { summary: { calls_succeeded: 12, calls_failed: 3, credits_charged: 21, failed_credits_charged: 0 }, balance: { credits: 4 } },
        credits_used: 0,
      }));
      return;
    }
    res.end(JSON.stringify({ success: false, error: { title: "not found" } }));
  });
  api.listen(0, "127.0.0.1");
  await once(api, "listening");
  t.after(() => api.close());

  const client = new Client({ name: "test-ops", version: "1" });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({
    command: process.execPath,
    args: [fileURLToPath(new URL("../dist/index.js", import.meta.url))],
    env: { SUPRSONIC_API_KEY: "omk_test", SUPRSONIC_BASE_URL: `http://127.0.0.1:${api.address().port}` },
  }));

  const acct = await client.callTool({ name: "suprsonic_account", arguments: { need: 500 } });
  assert.equal(Boolean(acct.isError), false);
  assert.ok(acct.content[0].text.includes('"failed_credits_charged": 0'));
  assert.ok(acct.content[0].text.includes(credits));
  assert.ok(acct.content[0].text.includes("[0 credits charged]"));

  const val = await client.callTool({
    name: "suprsonic_validate",
    arguments: { capability: "video-download", params: { url: "https://youtu.be/abc" }, max_credits: 5 },
  });
  assert.equal(Boolean(val.isError), false);
  assert.ok(val.content[0].text.includes('"status": "covered"'));
  assert.equal(seen[1].headers["x-suprsonic-max-credits"], "5");

  const usage = await client.callTool({ name: "suprsonic_usage", arguments: { days: 14, limit: 5 } });
  assert.equal(Boolean(usage.isError), false);
  assert.ok(usage.content[0].text.includes('"calls_failed": 3'));
  assert.ok(seen[2].url.includes("days=14") && seen[2].url.includes("limit=5"));

  const usageDefault = await client.callTool({ name: "suprsonic_usage", arguments: {} });
  assert.equal(Boolean(usageDefault.isError), false);
  assert.ok(seen[3].url.includes("days=7"));

  const topup = await client.callTool({ name: "suprsonic_topup", arguments: { pack: "starter" } });
  assert.equal(Boolean(topup.isError), false);
  assert.equal(topup.content[0].text.split(credits).length, 2);
  assert.doesNotMatch(topup.content[0].text, /private-alternative/);
  assert.match(topup.content[0].text, /"price_usd": 9/);
  assert.ok(seen[4].url.includes("/v1/account/topup?source=mcp-topup&pack=starter"));
});
