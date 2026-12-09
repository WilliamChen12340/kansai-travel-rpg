# Cloudflare Worker Proxy for Keyless Gemini AI

This Cloudflare Worker securely stores your `GEMINI_API_KEY` as a server-side secret so visitors on GitHub Pages can use the **AI Travel Advisor** without entering an API key.

## Built-in Protections
- **Origin Allowlist (CORS)**: Only accepts requests from `https://williamchen12340.github.io` (and `http://localhost:5173` for local testing).
- **Locked Model & Output Cap**: Enforces `gemini-2.5-flash` and caps `maxOutputTokens` to `1024`.
- **Payload Limit**: Rejects bodies over 12 KB.
- **Per-IP Rate Limit**: Max 12 requests/minute per IP (returns HTTP 429, triggering the game's graceful local fallback).

---

## Option 1: Deploy in 60 Seconds via Cloudflare Dashboard (No CLI Needed)

1. Sign in to [Cloudflare Dashboard](https://dash.cloudflare.com/) → **Workers & Pages** → **Create** → **Create Worker**.
2. Name it `kansai-travel-gemini-proxy` and click **Deploy**, then click **Edit code**.
3. Replace the editor contents with `cloudflare-worker/worker.js` and click **Deploy**.
4. Go to the Worker's **Settings** → **Variables and Secrets** → **Add**:
   - Type: **Secret**
   - Variable name: `GEMINI_API_KEY`
   - Value: your Google AI Studio Gemini API Key
5. Copy your Worker URL (e.g., `https://kansai-travel-gemini-proxy.<your-subdomain>.workers.dev`).

---

## Option 2: Deploy via Wrangler CLI

```bash
cd cloudflare-worker
npx wrangler login
npx wrangler secret put GEMINI_API_KEY
npx wrangler deploy
```

---

## Connect the Worker URL to GitHub Pages

Rebuild and deploy the frontend with `VITE_GEMINI_PROXY_URL` set to your Worker URL:

```bash
VITE_GEMINI_PROXY_URL="https://kansai-travel-gemini-proxy.<your-subdomain>.workers.dev" npm run build
```

Then publish `dist/` to the `gh-pages` branch. Every visitor will now automatically use Gemini AI with zero API key setup!
