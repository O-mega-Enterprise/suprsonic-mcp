# suprsonic-mcp

MCP server for [Suprsonic](https://suprsonic.ai). Gives any AI agent dozens of capabilities through one connection.

## Quick Start

Connect to the hosted server, nothing to install:

- URL: `https://suprsonic.ai/v1/mcp` (Streamable HTTP)
- Sign in: a client that supports MCP sign-in (OAuth), such as Claude, Claude Code, ChatGPT or VS Code, needs only the URL. On the first tool call it opens Suprsonic's sign-in; you allow it, and it receives a key of your account (listed on your API page as the app's name, where revoking it disconnects the app).
- Or a header: `Authorization: Bearer omk_your_key` (or `x-api-key: omk_your_key`, for a client or gateway that keeps `Authorization` for its own sign-in)

Or run the server on your own machine:

```bash
# Zero copy-paste sign-in (saves your key to ~/.config/suprsonic/key, 25 free credits, no card)
npx suprsonic login
npx -y suprsonic-mcp
```

Or pass an explicit key:

```bash
SUPRSONIC_API_KEY=omk_your_key npx -y suprsonic-mcp
```

### Zero-Credit Verification & Billing-on-Success Proof

Every `suprsonic-mcp` connection includes read-only tools that always cost **0 credits**:

- **`suprsonic_account`** (`GET /v1/account`): live credit balance, prepaid USD balance, welcome-credit confirmation status, per-account 30-day billing-on-success proof (`calls_succeeded`, `calls_failed`, `failed_credits_charged: 0`), and a 1-click checkout link when running low.
- **`suprsonic_topup`** (`GET /v1/account/topup`) lets you review the price and get a private Stripe link for your account. Ask “Show me the Developer pack checkout” or pass `{"pack":"dev"}`. You confirm in Stripe and keep using the same key.
- **`suprsonic_validate`** (`POST /v1/agent/validate`): check any capability payload and optional `max_credits` / `max_cost_usd` spend cap before spending credits.
- **`suprsonic_usage`** (`GET /v1/usage`): audit itemized deliveries, failed calls (`0 credits charged`), and refunds programmatically.

Get your API key (25 free credits, no card) at [suprsonic.ai/get-api-key](https://suprsonic.ai/get-api-key?utm_source=mcp-readme&utm_medium=github&utm_campaign=api_key) or test live calls with zero login in the [Interactive API Playground](https://suprsonic.ai/playground?utm_source=mcp-readme&utm_medium=github). For downloads, video analysis and transcription, buy [500 credits for $9](https://suprsonic.ai/get-api-key?buy_pack=starter_500&utm_source=mcp-readme&utm_medium=github&utm_campaign=pack) once. Credits are valid for 12 months. At three credits per successful download, that covers 166 downloads. See [all credit packs](https://suprsonic.ai/plans) for larger jobs.

Need fewer tools in your agent's context window? Connect one of our 4 focused hosted MCP servers: `/v1/mcp/web`, `/v1/mcp/enrich`, `/v1/mcp/voice`, or `/v1/mcp/video` (concise briefs for [Claude](https://suprsonic.ai/briefs/claude), [Perplexity](https://suprsonic.ai/briefs/perplexity), [Gemini](https://suprsonic.ai/briefs/gemini), and [Apify](https://suprsonic.ai/briefs/apify) developers). Listing the tools needs no key; on the hosted server a call without a valid key answers HTTP 401 with the sign-in challenge of the MCP authorization spec, which starts the sign-in in a client that supports it and says which header to send in one that does not.

The package is `suprsonic-mcp`. Earlier copies of this README named `@suprsonic/mcp`: that npm scope belongs to an unrelated company, so never install it.

## Hosted server

### Claude (claude.ai, Desktop, mobile)

In Claude, open **Customize > Connectors**, choose **Add custom connector** and enter `https://suprsonic.ai/v1/mcp`. The first time Claude uses a Suprsonic tool it shows **Connect**: sign in to Suprsonic, allow Claude, and the call goes on.

### Claude Code

```bash
claude mcp add --transport http suprsonic https://suprsonic.ai/v1/mcp
```

Then run `/mcp` in Claude Code and sign in to Suprsonic. Or skip the sign-in and pass your key:

```bash
claude mcp add --transport http suprsonic https://suprsonic.ai/v1/mcp --header "Authorization: Bearer omk_your_key"
```

### Cursor

Add to `~/.cursor/mcp.json` (or `.cursor/mcp.json` in a project):

```json
{
  "mcpServers": {
    "suprsonic": {
      "url": "https://suprsonic.ai/v1/mcp",
      "headers": {
        "Authorization": "Bearer omk_your_key"
      }
    }
  }
}
```

### Codex

Add to `~/.codex/config.toml` (the Codex CLI, its IDE extension and the ChatGPT desktop app share this file) and set `SUPRSONIC_API_KEY` to your key in the environment Codex runs in, so the key stays out of the file:

```toml
[mcp_servers.suprsonic]
url = "https://suprsonic.ai/v1/mcp"
bearer_token_env_var = "SUPRSONIC_API_KEY"
```

The [video download MCP server guide](https://suprsonic.ai/compare/video-download-mcp-server) walks through it with Claude Code and Cursor too.

### VS Code

Add to `.vscode/mcp.json` (VS Code asks for the key once and stores it as a secret):

```json
{
  "inputs": [
    { "type": "promptString", "id": "suprsonic-key", "description": "Suprsonic API key (omk_...)", "password": true }
  ],
  "servers": {
    "suprsonic": {
      "type": "http",
      "url": "https://suprsonic.ai/v1/mcp",
      "headers": {
        "Authorization": "Bearer ${input:suprsonic-key}"
      }
    }
  }
}
```

### Claude API (MCP connector)

Send the beta header `anthropic-beta: mcp-client-2025-11-20` and add to your Messages request:

```json
{
  "mcp_servers": [
    { "type": "url", "url": "https://suprsonic.ai/v1/mcp", "name": "suprsonic", "authorization_token": "omk_your_key" }
  ],
  "tools": [
    { "type": "mcp_toolset", "mcp_server_name": "suprsonic" }
  ]
}
```

### OpenAI Responses API

Add to the request's `tools`:

```json
{
  "type": "mcp",
  "server_label": "suprsonic",
  "server_url": "https://suprsonic.ai/v1/mcp",
  "authorization": "omk_your_key",
  "require_approval": "never"
}
```

### Docker (amd64 & arm64)

Run the MCP server in a container with zero local Node.js setup (works with Docker MCP Toolkit, self-hosted n8n, LangChain, CrewAI, and CI runners):

```bash
docker run --rm -i -e SUPRSONIC_API_KEY=omk_your_key suprsonicai/mcp-server
```

Or expose the Streamable HTTP endpoint on port `3100`:

```bash
docker run --rm -p 3100:3100 -e SUPRSONIC_API_KEY=omk_your_key suprsonicai/mcp-server --http --port 3100
```

## Local server (npx)

### Claude Desktop

Add to `~/Library/Application Support/Claude/claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "suprsonic": {
      "command": "npx",
      "args": ["-y", "suprsonic-mcp"],
      "env": {
        "SUPRSONIC_API_KEY": "omk_your_key"
      }
    }
  }
}
```

The same entry works in Cursor's `mcp.json`.

### Your own HTTP endpoint

To serve the HTTP transport from your own machine instead of using the hosted server:

```bash
SUPRSONIC_API_KEY=omk_your_key npx -y suprsonic-mcp --http --port 3100
```

Then connect to `http://localhost:3100/mcp`.

## Available Tools

A call costs credits only when it succeeds. Where a range is shown, the mode you pick sets the price.

<!-- BEGIN GENERATED: tools (scripts/generate_capability_artifacts.py, from apps/shared/data/unified-apis.json; edit the registry, never this table) -->
| Tool | What it does | Credits |
|------|-------------|---------|
| search | Live Google web, News, Scholar, Shopping, and Maps search (SERP or cited AI synthesis) | 1-3 |
| scrape | Scrape any webpage (including JavaScript and anti-bot pages) into clean LLM-ready Markdown or HTML | 1-5 |
| profiles | Find and enrich professional profiles | 3 |
| emails | Find professional email addresses | 2 |
| phones | Find a person's direct phone numbers | 29 |
| images | Generate studio-quality images, product visuals, hero art, and illustrations from text prompts | 1-5 |
| tts | Generate lifelike spoken voiceovers and narration (text-to-speech MP3 or linear16 PCM) | 2 |
| stt | Transcribe audio, or a video from its link, to text with a time for every word | 2+ |
| sound-generate | Generate sound effects and short music tracks from text prompts (NOT speech: use tts for spoken voice) | 4 |
| sms | Send SMS or WhatsApp messages. Default channel is SMS (reliable delivery). WhatsApp goes only to a number linked to your own account. | 1 |
| documents | Extract structured data from URLs or content | 3 |
| companies | Enrich company data by domain | 3 |
| email-verify | Verify email deliverability in real time (MX, SMTP mailbox check, disposable and catch-all detection) | 1 |
| phone-verify | Check whether a phone number is valid and in service, its line type and carrier | 3 |
| transcribe | Transcribe audio, a video file or a video from its link, with speaker diarization and timestamps | 3+ |
| invoice-parse | Extract structured data from invoices and receipts | 3 |
| subtitle | Generate SRT/VTT subtitles from audio, a video file or a video's link | 2+ |
| file-convert | Convert documents, web pages, spreadsheets and images between formats | 2 |
| bg-remove | Remove the background from any image, at the image's own size or a smaller one you choose. Returns a transparent PNG. | 2 |
| screenshot | Capture a rendered screenshot of any webpage | 1 |
| code-execute | Execute code in a secure sandbox with pre-configured environments | 2 |
| site-intel | Get comprehensive domain intelligence: WHOIS, DNS, SSL, tech stack, email security, hosting | 1-2 |
| research | Multi-step live web research: search, scrape, enrich entities, and synthesize into a cited report | 10-35 |
| video-info | Get one video's details, formats and captions (YouTube, TikTok), or the videos of a whole channel, playlist or account | 1 |
| video-download | Download video from any URL and return a temporary download link | 2-3 |
| video-watch | Watch a video from its link and answer a question about it: time-stamped pictures of what is shown and a time-stamped transcript of what is said | 5 |
| ad-breakdown | Break down a TikTok, Instagram Reels, YouTube or Facebook video ad into its hook, script, transcript, pacing and scene-by-scene storyboard | 8 |
| domains | Find domain names and the extensions that fit a business | 1-5 |
<!-- END GENERATED: tools -->

### Google Maps, Per-1,000 Prepaid Balance & 1-Line Drop-In APIs

- **Google Maps & Verticals on `search`**: Pass `vertical: "maps"` (with optional `ll: "@lat,lng,13z"`), `vertical: "reviews"` (by `data_id` or `place_id`, paged with `page_token`), `vertical: "scholar"`, `vertical: "shopping"`, or `vertical: "news"`.
- **Prepaid dollars** apply only to tools and modes with a price per 1,000 calls. For example, a [$25 prepaid balance](https://suprsonic.ai/get-api-key?buy_pack=balance_25&utm_source=mcp-readme&utm_medium=github&utm_campaign=pack) can pay for search, scraping or `video-info` captions. Downloads, video analysis and transcription still require credits. When the remaining funds fall below the cost of the last call, the server shows the applicable refill link if the API provided one.
- **Captions**. Try YouTube or TikTok captions without an account at [suprsonic.ai/youtube-transcript](https://suprsonic.ai/youtube-transcript?utm_source=mcp-readme&utm_medium=github) or [suprsonic.ai/tiktok-transcript](https://suprsonic.ai/tiktok-transcript?utm_source=mcp-readme&utm_medium=github).
- **1-Line REST Drop-Ins**: Client code written for SerpAPI, Firecrawl, Hunter.io, ZeroBounce's /v2/validate, People Data Labs or BuiltWith requests can keep working by swapping the base URL; each guide at [suprsonic.ai/switch](https://suprsonic.ai/switch) lists the fields that differ. Suprsonic is not affiliated with or endorsed by SerpAPI, Firecrawl, Hunter.io, ZeroBounce, People Data Labs or BuiltWith; their names are trademarks of their owners, used here only to say which requests Suprsonic accepts.

## Check a download in a later tool call

For a whole video or audio file, call `video-download` with `{"url":"https://www.youtube.com/watch?v=jNQXAC9IVRw","format":"m4a","background":true}`. If the result says `processing`, keep its `job_id`. After `retry_after_seconds`, call the same tool with `{"job_id":"YOUR_JOB_ID","background":true}`. Repeat while processing.

On `done`, save the file from `download_url` within 24 hours of completion. The first handoff costs 2 credits for M4A or MP3 and 3 for MP4. Pending checks and repeat collections of the same job are free. For clips, use the regular call or a webhook.

## Response Format

Every tool returns a unified response object:

```json
{
  "success": true,
  "data": {
    "results": [
      { "title": "OpenAI raises $6.6B", "url": "https://...", "snippet": "..." }
    ]
  },
  "error": null,
  "metadata": {
    "provider_used": "serperdev",
    "providers_tried": ["serperdev"],
    "response_time_ms": 1200,
    "request_id": "req_abc123"
  },
  "credits_used": 1
}
```

On failure, `success` is `false` and `error` contains the details (see below).

## Error Handling

Every error is the same object. A capability that fails returns it as `error` in the response above, with `success` set to `false` and no credits charged. A refused call (an invalid key, too few credits, a rate limit) answers HTTP 401, 402 or 429 with the object under `detail`:

```json
{
  "detail": {
    "type": "https://api.o-mega.ai/errors/insufficient-credits",
    "title": "Insufficient Suprsonic API credits",
    "status": 402,
    "detail": "This call needs 2 credits, and your Suprsonic account has used its 25 free credits. $9 buys 500 credits once, about 250 more calls like this one, with no subscription.",
    "is_retriable": false,
    "error_category": "billing",
    "alternative_action": "Buy 500 credits for $9 once, with no subscription, at https://suprsonic.ai/plans."
  }
}
```

Error categories: `transient` (retry safe), `permanent` (bad request), `authentication` (invalid key), `billing` (out of credits), `content_access` (that URL cannot be served: blocked, region-locked or private).

When using MCP, the AI agent receives the whole error object in the tool response, so it can decide whether to retry from `is_retriable` and `retry_after_seconds`, and tell you what `alternative_action` says to do.

Full API reference with all parameters and example responses: [suprsonic.ai/apis](https://suprsonic.ai/apis)
