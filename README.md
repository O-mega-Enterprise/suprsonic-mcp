# suprsonic-mcp

MCP server for [Suprsonic](https://suprsonic.ai). Gives any AI agent dozens of capabilities through one connection.

## Quick Start

Connect to the hosted server, nothing to install:

- URL: `https://suprsonic.ai/v1/mcp` (Streamable HTTP)
- Sign in: a client that supports MCP sign-in (OAuth), such as Claude, Claude Code, ChatGPT or VS Code, needs only the URL. On the first tool call it opens Suprsonic's sign-in; you allow it, and it receives a key of your account (listed on your API page as the app's name, where revoking it disconnects the app).
- Or a header: `Authorization: Bearer omk_your_key` (or `x-api-key: omk_your_key`, for a client or gateway that keeps `Authorization` for its own sign-in)

Or run the server on your own machine:

```bash
SUPRSONIC_API_KEY=omk_your_key npx -y suprsonic-mcp
```

Get your API key (25 free credits) at [suprsonic.ai/get-api-key](https://suprsonic.ai/get-api-key?utm_source=mcp-readme&utm_medium=github&utm_campaign=api_key). Credits are bought once, with no subscription, and never expire: [$9 for 500](https://suprsonic.ai/get-api-key?buy_pack=starter_500&utm_source=mcp-readme&utm_medium=github&utm_campaign=pack), [$25 for 2,000](https://suprsonic.ai/get-api-key?buy_pack=builder_2000&utm_source=mcp-readme&utm_medium=github&utm_campaign=pack), or a [$25 prepaid balance](https://suprsonic.ai/get-api-key?buy_pack=balance_25&utm_source=mcp-readme&utm_medium=github&utm_campaign=pack) priced per 1,000 calls. Both offer the same tools at the same prices. Listing the tools needs no key; on the hosted server a call without a valid key answers HTTP 401 with the sign-in challenge of the MCP authorization spec, which starts the sign-in in a client that supports it and says which header to send in one that does not.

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

### Smithery

Suprsonic is listed on Smithery as [suprsonic](https://smithery.ai/servers/suprsonic). Add it to your Smithery toolbox and paste your key when Smithery asks for it; Smithery passes it to the hosted server as `x-api-key`.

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
| search | Search the web with SERP, AI synthesis, or both | 1-3 |
| scrape | Extract content from any URL as Markdown or HTML | 1-5 |
| profiles | Find and enrich professional profiles | 3 |
| emails | Find professional email addresses | 2 |
| phones | Find a person's direct phone numbers | 29 |
| images | Generate images from text prompts | 1-5 |
| tts | Convert text to speech audio | 2 |
| stt | Transcribe audio, or a video from its link, to text with a time for every word | 2+ |
| sound-generate | Generate sound effects and short music tracks from text prompts (NOT speech: use tts for spoken voice) | 4 |
| sms | Send SMS or WhatsApp messages. Default channel is SMS (reliable delivery). WhatsApp requires recipient opt-in: they must have messaged your Business number within 24 hours. | 1 |
| documents | Extract structured data from URLs or content | 3 |
| companies | Enrich company data by domain | 3 |
| email-verify | Check whether an email address takes mail, or is disposable | 1 |
| phone-verify | Check whether a phone number is valid and in service, its line type and carrier | 3 |
| transcribe | Transcribe audio, a video file or a video from its link, with speaker diarization and timestamps | 3+ |
| invoice-parse | Extract structured data from invoices and receipts | 3 |
| subtitle | Generate SRT/VTT subtitles from audio, a video file or a video's link | 2+ |
| file-convert | Convert documents, web pages, spreadsheets and images between formats | 2 |
| bg-remove | Remove the background from any image, at the image's own size or a smaller one you choose. Returns a transparent PNG. | 2 |
| screenshot | Capture a rendered screenshot of any webpage | 1 |
| code-execute | Execute code in a secure sandbox with pre-configured environments | 2 |
| site-intel | Get comprehensive domain intelligence: WHOIS, DNS, SSL, tech stack, email security, hosting | 1-2 |
| research | Multi-step deep research: search, scrape, enrich entities, and synthesize into a cited report | 10-35 |
| video-info | Get one video's details, formats and captions (YouTube, TikTok), or the videos of a whole channel, playlist or account | 1 |
| video-download | Download video from any URL and return a temporary download link | 2-3 |
| video-watch | Watch a video from its link: time-stamped pictures of what is shown and a time-stamped transcript of what is said | 5 |
| domains | Find domain names and the extensions that fit a business | 1-5 |
<!-- END GENERATED: tools -->

### Google Maps, Per-1,000 Prepaid Balance & 1-Line Drop-In APIs

- **Google Maps & Verticals on `search`**: Pass `vertical: "maps"` (with optional `ll: "@lat,lng,13z"`), `vertical: "reviews"` (by `data_id` or `place_id`, paged with `page_token`), `vertical: "scholar"`, `vertical: "shopping"`, or `vertical: "news"`.
- **Non-expiring `$25` prepaid balance**: Every MCP tool call is billed at Suprsonic's per-1,000 volume rate when your account holds a prepaid dollar balance (`$2` video details & YouTube/TikTok captions with 0 charged when a video has none, `$1-$5` scrape, `$3` Google search, `$6` Google Maps & email verification, `$2` site-intel, `$10` company enrichment, `$40` found work email), with failed calls free. Try YouTube or TikTok captions without an account at [suprsonic.ai/youtube-transcript](https://suprsonic.ai/youtube-transcript?utm_source=mcp-readme&utm_medium=github) or [suprsonic.ai/tiktok-transcript](https://suprsonic.ai/tiktok-transcript?utm_source=mcp-readme&utm_medium=github).
- **1-Line REST Drop-Ins**: Client code written for SerpAPI, Firecrawl, Hunter.io, ZeroBounce's /v2/validate, People Data Labs or BuiltWith requests can keep working by swapping the base URL; each guide at [suprsonic.ai/switch](https://suprsonic.ai/switch) lists the fields that differ. Suprsonic is not affiliated with or endorsed by SerpAPI, Firecrawl, Hunter.io, ZeroBounce, People Data Labs or BuiltWith; their names are trademarks of their owners, used here only to say which requests Suprsonic accepts.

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
    "detail": "This call needs 2 credits, and your Suprsonic account has used its 25 free credits: Suprsonic calls continue with the free 7-day Pro trial. This is your Suprsonic credit balance, not a provider's.",
    "is_retriable": false,
    "error_category": "billing",
    "alternative_action": "Start the free Pro trial at https://suprsonic.ai/app/subscription: 300 credits for 7 days, then 2,000 a month at $29 unless you cancel (a card is needed, and nothing is charged until the trial ends)."
  }
}
```

Error categories: `transient` (retry safe), `permanent` (bad request), `authentication` (invalid key), `billing` (out of credits), `content_access` (that URL cannot be served: blocked, region-locked or private).

When using MCP, the AI agent receives the whole error object in the tool response, so it can decide whether to retry from `is_retriable` and `retry_after_seconds`, and tell you what `alternative_action` says to do.

Full API reference with all parameters and example responses: [suprsonic.ai/apis](https://suprsonic.ai/apis)
