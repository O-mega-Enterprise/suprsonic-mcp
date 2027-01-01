# Suprsonic MCP Server

Unified API for AI agents. One API key, dozens of capabilities.

## What This Server Does

This MCP server gives your agent real-world capabilities through a single connection: web search, scraping, profile and company enrichment, email finding and verification, images, speech, transcription, code execution, deep research and more. No provider signups, no OAuth, no credential management.

## Available Tools

Inputs listed as optional can be left out: the API applies its own default. A call costs credits only when it succeeds; where a range is shown, the mode sets the price.

<!-- BEGIN GENERATED: tools (scripts/generate_capability_artifacts.py, from apps/shared/data/unified-apis.json; edit the registry, never this table) -->
| Tool | What it does | Inputs | Credits |
|------|-------------|--------|---------|
| search | Live Google web, News, Scholar, Shopping, and Maps search (SERP or cited AI synthesis) | query; optional: num_results, country, page, language, location, freshness, vertical, ll, sort_by, page_token, mode | 1-3 |
| scrape | Scrape any webpage (including JavaScript and anti-bot pages) into clean LLM-ready Markdown or HTML | url; optional: output, wait_for, timeout, main_content_only, max_age, mode | 1-5 |
| profiles | Find and enrich professional profiles | optional: linkedin_url, first_name, last_name, company, include_image | 3 |
| emails | Find professional email addresses | first_name, last_name, domain; optional: company, providers | 2 |
| phones | Find a person's direct phone numbers | optional: linkedin_url, email, first_name, last_name, domain, company | 29 |
| images | Generate studio-quality images, product visuals, hero art, and illustrations from text prompts | prompt; optional: aspect_ratio, image_size | 1-5 |
| tts | Generate lifelike spoken voiceovers and narration (text-to-speech MP3 or linear16 PCM) | text; optional: voice_model, provider, encoding, sample_rate | 2 |
| stt | Transcribe audio, or a video from its link, to text with a time for every word | optional: audio_url, audio_base64, language, source_job_id | 2+ |
| sound-generate | Generate sound effects and short music tracks from text prompts (NOT speech: use tts for spoken voice) | prompt; optional: duration_seconds, prompt_influence, output_format | 4 |
| sms | Send SMS or WhatsApp messages. Default channel is SMS (reliable delivery). WhatsApp goes only to a number linked to your own account. | to, message; optional: channel | 1 |
| documents | Extract structured data from URLs or content | extraction_prompt; optional: url, content, schema | 3 |
| companies | Enrich company data by domain | domain; optional: company_name | 3 |
| email-verify | Verify email deliverability in real time (MX, SMTP mailbox check, disposable and catch-all detection) | email | 1 |
| phone-verify | Check whether a phone number is valid and in service, its line type and carrier | number; optional: country | 3 |
| transcribe | Transcribe audio, a video file or a video from its link, with speaker diarization and timestamps | audio_url; optional: language, speaker_labels, by_speaker, source_job_id | 3+ |
| invoice-parse | Extract structured data from invoices and receipts | document_url | 3 |
| subtitle | Generate SRT/VTT subtitles from audio, a video file or a video's link | audio_url; optional: language, format, source_job_id | 2+ |
| file-convert | Convert documents, web pages, spreadsheets and images between formats | file_url, source_format; optional: target_format | 2 |
| bg-remove | Remove the background from any image, at the image's own size or a smaller one you choose. Returns a transparent PNG. | image_url; optional: size, format | 2 |
| screenshot | Capture a rendered screenshot of any webpage | url; optional: width, height, format, full_page | 1 |
| code-execute | Execute code in a secure sandbox with pre-configured environments | code; optional: language, timeout, template | 2 |
| site-intel | Get comprehensive domain intelligence: WHOIS, DNS, SSL, tech stack, email security, hosting | domain; optional: mode | 1-2 |
| research | Multi-step live web research: search, scrape, enrich entities, and synthesize into a cited report | query; optional: depth, enrich_entities, include_analysis, synthesis, source_types, max_sources, freshness | 10-35 |
| video-info | Get one video's details, formats and captions (YouTube, TikTok), or the videos of a whole channel, playlist or account | url; optional: max_videos, captions, caption_times | 1 |
| video-download | Download video from any URL and return a temporary download link | optional: url, job_id, quality, format, start_seconds, end_seconds, background | 2-3 |
| video-watch | Watch a video from its link and answer a question about it: time-stamped pictures of what is shown and a time-stamped transcript of what is said | url; optional: start_seconds, end_seconds, frames, language, question, source_job_id, frame_times, included_only | 5 |
| ad-breakdown | Break down a TikTok, Instagram Reels, YouTube or Facebook video ad into its hook, script, transcript, pacing and scene-by-scene storyboard | url; optional: frames, language, context | 8 |
| domains | Find domain names and the extensions that fit a business | optional: mode, company_name, description, company_id, purpose, search_options, query, domains, tlds, exact_extension, offset | 1-5 |
<!-- END GENERATED: tools -->

## Authentication

One Suprsonic API key (`omk_...`). Get your key at: https://suprsonic.ai/app/api (a new account starts with 25 free credits once its email is confirmed, no card; its first key is made when that page first opens)
- Hosted server: a client that supports MCP sign-in (OAuth) needs only the URL; it signs the user in on the first tool call and receives a key of their account. Any other client sends the key as the header `Authorization: Bearer omk_...` (or `x-api-key: omk_...`)
- Local server: set the environment variable `SUPRSONIC_API_KEY`

## Connecting

Hosted (Streamable HTTP, nothing to install): `https://suprsonic.ai/v1/mcp`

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

Local (stdio):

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

The package is `suprsonic-mcp`. Do not install `@suprsonic/mcp`: that npm scope belongs to an unrelated company.

Both servers offer the same tools at the same prices. Listing them needs no key; a call without a valid key answers with the API's own error, which says where to get one.

## Response Format

All tools return: `{success, data, error, metadata, credits_used}`

Errors include `is_retriable` (boolean) and `retry_after_seconds` for automatic retry logic, and `alternative_action` says what to do instead (for a call refused for too few credits, where to add them).

## Links

- API docs: https://suprsonic.ai/docs/api
- OpenAPI spec: https://suprsonic.ai/v1/openapi.json
- npm: https://www.npmjs.com/package/suprsonic-mcp
- Python SDK: https://pypi.org/project/suprsonic/
- TypeScript SDK: https://www.npmjs.com/package/suprsonic
