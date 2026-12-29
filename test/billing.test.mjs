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
