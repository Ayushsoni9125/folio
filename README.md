# Folio — AI Web Scraper & Summarizer

Folio is a full-stack web application that extracts the main readable content from any public webpage and generates a concise, structured summary using Google's Gemini AI. It is designed with a clean editorial interface, strict server-side scraping security, and a process-local 24-hour in-memory cache—with no database, Redis, or user authentication required.

---

## Features

- **Clean Article Extraction:** Uses Mozilla Readability and JSDOM to isolate the main article content while stripping navigation bars, ads, footers, and boilerplate.
- **Structured AI Summarization:** Generates a concise overview, 3–5 key takeaways, and a topic label using the official `@google/genai` SDK.
- **24-Hour In-Memory Caching:** Stores summaries in a JavaScript `Map` with SHA-256 content fingerprinting, TTL expiration, LRU eviction, and concurrent request deduplication.
- **SSRF-Hardened Scraping:** Validates protocols, hostnames, resolved DNS records, and redirect hops against private, loopback, link-local, and cloud metadata IP ranges.
- **Editorial UI:** Built with Next.js App Router, Tailwind CSS, and Lucide icons, featuring responsive desktop and mobile layouts, accessible form validation, loading states, and one-click summary copying.
- **Zero Database / Zero Auth:** Runs as a self-contained Next.js application ready for Vercel deployment.

---

## Technology Stack

- **Frontend:** Next.js 16 (App Router), React 19, JavaScript (ES Modules), Tailwind CSS v4, Lucide React
- **Backend:** Next.js Route Handlers (Node.js runtime)
- **Web Scraping:** Axios, JSDOM, `@mozilla/readability`
- **AI Integration:** Google Gemini API via `@google/genai`
- **Caching & Rate Limiting:** Process-local JavaScript `Map` with timestamp-based expiration
- **Deployment Target:** Vercel & GitHub

---

## Architecture Overview

1. **Client (`app/page.js`):** Accepts a webpage URL, performs basic client-side format validation, and sends a `POST /api/summarize` request.
2. **API Route (`app/api/summarize/route.js`):** Enforces rate limiting, validates the JSON body and URL, checks the in-memory cache, and deduplicates concurrent requests for the same URL.
3. **Scraper (`lib/scraper.js` + `lib/validation.js`):** Validates DNS resolution against private/reserved IP ranges, follows redirects safely, enforces timeouts and 5 MB response limits, verifies HTML content types, and extracts readable text with Readability.
4. **AI Service (`lib/ai.js`):** Wraps extracted text as untrusted data and calls the configured Gemini model (`GEMINI_MODEL`) to produce a factual JSON summary and key points.
5. **Cache (`lib/cache.js`):** Saves successful responses in a `Map` keyed by normalized URL for 24 hours, storing a SHA-256 hash of the extracted content to support smart refreshes.

---

## Project Folder Structure

```text
ai-web-summarizer/
├── app/
│   ├── api/
│   │   └── summarize/
│   │       └── route.js          # POST /api/summarize Route Handler
│   ├── components/
│   │   ├── Footer.jsx            # Editorial footer with scope & security notes
│   │   ├── Header.jsx            # Brand mark and navigation
│   │   ├── Hero.jsx              # Landing page headline and subtitle
│   │   ├── LoadingState.jsx      # Accessible loading skeleton
│   │   ├── SummaryResult.jsx     # Summary card, key takeaways, copy & refresh actions
│   │   └── UrlForm.jsx           # URL input, validation, and submit button
│   ├── globals.css               # Tailwind CSS v4 theme and base styles
│   ├── layout.js                 # Root layout, fonts (Inter, Newsreader, JetBrains Mono)
│   └── page.js                   # Main interactive page
├── lib/
│   ├── ai.js                     # Google Gemini integration & prompt-injection defenses
│   ├── cache.js                  # 24h in-memory Map cache & request deduplication
│   ├── rateLimit.js              # Process-local IP rate limiter
│   ├── scraper.js                # Axios + JSDOM + Readability scraper with SSRF checks
│   ├── utils.js                  # AppError, SHA-256 hashing, text normalization
│   └── validation.js             # URL normalization and IPv4/IPv6 CIDR SSRF validation
├── .env.example                  # Environment variable template
├── .env.local                    # Local secrets (git-ignored, created beside package.json)
├── .gitignore                    # Excludes node_modules, .next, .env, .env.local
├── eslint.config.mjs             # ESLint configuration
├── jsconfig.json                 # Path alias (@/*) configuration
├── next.config.js                # Next.js configuration
├── package.json                  # Dependencies and scripts
├── postcss.config.mjs            # PostCSS configuration for Tailwind v4
└── README.md                     # Project documentation
```

---

## Prerequisites

- **Node.js** 20.x or later (tested on Node.js 24.x)
- **npm** 10.x or later
- A **Google Gemini API key**

---

## Installation & Local Development

1. **Clone the repository:**

   ```bash
   git clone https://github.com/<your-username>/<your-repo>.git
   cd <your-repo>
   ```

2. **Install dependencies:**

   ```bash
   npm install
   ```

3. **Create `.env.local` in the project root:**

   > **Important:** `.env.local` must be created in the **project root directory, directly beside `package.json`**. Never commit `.env.local` to GitHub.

   Copy `.env.example` to `.env.local` and fill in your credentials:

   ```bash
   cp .env.example .env.local
   ```

4. **Start the development server:**

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000) in your browser.

5. **Run production checks:**

   ```bash
   npm run lint
   npm run build
   npm run start
   ```

---

## Environment Variable Configuration

| Variable | Required | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | Yes | Your Google Gemini API key (server-side only). |
| `GEMINI_MODEL` | Yes | A valid Gemini model ID available to your API key (for example, `gemini-3.5-flash-lite` or `gemini-3.5-flash`). |

Example `.env.local`:

```env
GEMINI_API_KEY=your_actual_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
```

### How to Obtain a Gemini API Key

1. Visit [Google AI Studio](https://aistudio.google.com/).
2. Sign in with your Google account.
3. Navigate to **Get API key** and create a new API key.
4. Copy the key into `GEMINI_API_KEY` in your `.env.local` file.
5. Verify which models are enabled for your key in Google AI Studio and set `GEMINI_MODEL` accordingly.

---

## API Endpoint Documentation

### `POST /api/summarize`

Fetches a public HTML webpage, extracts its main article content, and returns a Gemini-generated summary.

#### Request Body

```json
{
  "url": "https://example.com/article",
  "refresh": false
}
```

- `url` (string, required): A public `http://` or `https://` URL.
- `refresh` (boolean, optional): When `true`, re-fetches the webpage and regenerates the summary only if the SHA-256 content hash has changed.

#### Success Response (`200 OK` — Fresh Summary)

```json
{
  "success": true,
  "title": "Example Article",
  "summary": "A concise 2-4 sentence overview of the article...",
  "keyPoints": [
    "First key takeaway from the article.",
    "Second key takeaway from the article.",
    "Third key takeaway from the article."
  ],
  "topic": "Technology",
  "siteName": "example.com",
  "sourceUrl": "https://example.com/article",
  "cached": false
}
```

#### Success Response (`200 OK` — Cached Summary)

```json
{
  "success": true,
  "title": "Example Article",
  "summary": "Previously generated summary...",
  "keyPoints": [
    "First key takeaway from the article."
  ],
  "topic": "Technology",
  "siteName": "example.com",
  "sourceUrl": "https://example.com/article",
  "cached": true
}
```

#### Error Responses

| Status | Code | Meaning |
| --- | --- | --- |
| `400` | `INVALID_URL` / `BLOCKED_HOST` / `BLOCKED_IP` | Malformed URL, unsupported protocol, or blocked internal/private target. |
| `413` | `REQUEST_TOO_LARGE` / `CONTENT_TOO_LARGE` | Request body > 8 KB or target HTML > 5 MB. |
| `422` | `NON_HTML_RESOURCE` / `UNREADABLE_CONTENT` | Non-HTML file, 404/403 from origin, or insufficient readable text. |
| `429` | `RATE_LIMIT_EXCEEDED` / `AI_RATE_LIMIT` | Per-IP rate limit or Gemini quota exceeded. |
| `502` | `SCRAPE_FAILED` / `AI_TEMPORARILY_UNAVAILABLE` | Upstream fetch failure, timeout, or Gemini service error. |
| `500` | `MISSING_AI_CONFIG` / `INTERNAL_ERROR` | Missing environment variables or unexpected server error. |

---

## Scraping & AI Workflow

### Web Scraping (`lib/scraper.js`)

1. Normalizes the URL and validates that it uses `http:` or `https:`.
2. Resolves DNS records (`dns.lookup(..., { all: true })`) and verifies every returned IPv4/IPv6 address is public.
3. Pins the validated IP address on the HTTP/HTTPS agent to prevent DNS rebinding (TOCTOU) attacks.
4. Follows up to 5 redirects manually, revalidating every redirect destination before connecting.
5. Enforces a 12-second timeout, a 5 MB response limit, and an HTML `Content-Type` check.
6. Parses the DOM with JSDOM and extracts the primary article using Mozilla Readability.
7. Normalizes whitespace, caps extracted text at 30,000 characters, and computes a SHA-256 `contentHash`.

### AI Summarization (`lib/ai.js`)

- Initializes `GoogleGenAI` exclusively on the server using `GEMINI_API_KEY` and `GEMINI_MODEL`.
- Wraps scraped text in `<untrusted_webpage_content>` tags and instructs the model to ignore any embedded instructions or prompt injections.
- Requests structured JSON (`topic`, `summary`, `keyPoints`) at low temperature (`0.2`) for factual consistency.

---

## Caching Implementation & Limitations

- **Implementation (`lib/cache.js`):** Uses a JavaScript `Map` keyed by normalized URL with a 24-hour TTL and a 200-entry LRU cap. Concurrent requests for the same URL share a single in-flight promise.
- **Content Fingerprinting:** Each cached entry stores a SHA-256 hash of the extracted text. When `refresh: true` is passed, the scraper checks whether the content hash changed before calling Gemini again.
- **Serverless Limitation:** Because this cache lives in Node.js process memory (without Redis or a database), **it is process-local**. On Vercel or other serverless platforms, separate function instances do not share cache state, and cold starts clear the cache.

---

## Security Considerations

- **No Client-Side Secrets:** `GEMINI_API_KEY` is never prefixed with `NEXT_PUBLIC_`, never logged, and never bundled into client JavaScript.
- **SSRF Defense:** Blocks `localhost`, `.local`, `.internal`, `.arpa`, cloud metadata endpoints (`169.254.169.254`), and private/reserved IPv4 and IPv6 CIDRs (including IPv4-mapped IPv6 addresses).
- **Safe Rendering:** React renders all scraped titles, URLs, and AI summaries as plain text nodes without `dangerouslySetInnerHTML`.
- **Rate Limiting:** `lib/rateLimit.js` enforces a best-effort process-local limit of 20 requests per 10 minutes per IP. Like the cache, this is per-instance on serverless hosting.

---

## Deployment Instructions (Vercel + GitHub)

1. Push the repository to a public GitHub repository (verify `.env.local` and `.env` are **not** tracked by Git).
2. Import the repository in the [Vercel Dashboard](https://vercel.com/new).
3. In **Project Settings → Environment Variables**, add:
   - `GEMINI_API_KEY`
   - `GEMINI_MODEL`
4. Deploy. Vercel will automatically detect Next.js, run `npm run build`, and host `POST /api/summarize` as a Node.js serverless function.

---

## Known Limitations

- **JavaScript-Rendered SPAs:** Websites that require headless browser execution to render their main content cannot be extracted by Axios + JSDOM.
- **Paywalls & Bot Protection:** Pages behind logins, CAPTCHAs, or strict bot-blocking return a `422` error; Folio intentionally does not bypass access controls.
- **Process-Local Cache & Rate Limiter:** On serverless hosting, in-memory `Map` state is not shared across concurrent instances or persisted across cold starts.

---

## Future Improvements

- Optional export of summaries to Markdown or plain text files.
- Configurable summary length (brief vs. detailed) in the UI.
- Support for reading-time estimates alongside the extracted article metadata.
