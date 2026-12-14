# Arcade Portal

A static game portal for Drift Boss, Territorial.io, Bloxd.io, Drive Mad, DEADSHOT.io, Diep.io, Smash Karts, Shell Shockers, Agar.io, and Slither.io. The three added games are Drive Mad, DEADSHOT.io, and Diep.io. Smash Karts, Shell Shockers, Agar.io, and Slither.io are launched in the current tab because they do not load reliably inside the portal player. Use the browser Back button to return.

## Homework helpers

The first helper runs the SmolLM3 3B model on the device with WebLLM. It has no AI API key and keeps the conversation in the page. First use downloads about 2 GB from Hugging Face. It needs recent Chrome, WebGPU, enough graphics memory, and an internet connection for the first download.

The second helper uses Gemini through a Cloudflare Worker. The Worker keeps `GEMINI_API_KEY` server-side, restricts browser requests to the published GitHub Pages origin, checks input length, and applies an approximate per-IP rate limit. Messages are sent to Google Gemini when that helper is used. Never put an API key in `index.html`, `wrangler.toml`, or this public repository.

### Set up the Gemini helper

1. Create a Gemini API key privately in [Google AI Studio](https://aistudio.google.com/apikey). Do not paste the key into the portal or a chat.
2. Install Node.js if needed, then open a terminal in this folder and run `npx wrangler login`.
3. Run `npx wrangler secret put GEMINI_API_KEY` and paste the key into Wrangler's private prompt.
4. Run `npx wrangler deploy` from this folder.
5. Copy the HTTPS `workers.dev` address Wrangler prints. Open the portal, paste that address into **Your Gemini Worker address**, and select **Connect**. The address is saved in that browser only.

The Worker only accepts browser requests from `https://wqer2141.github.io`. It allows about eight requests per minute per IP in each Cloudflare location; Cloudflare says these limits are approximate. People on the same network may share the allowance. Gemini's free-tier access and limits depend on the Google account and project; paid usage can cost money, so check Google AI Studio's [pricing](https://ai.google.dev/gemini-api/docs/pricing) and usage page before enabling billing.

Both helpers can make mistakes. Check important work, and use them to understand assignments rather than submit generated answers as your own.

## Publish with GitHub Pages

1. Upload `index.html` to the repository's top level.
2. Open **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**.
4. Choose the `main` branch and `/ (root)`, then save.

The repository and source files are public. The Gemini Worker is deployed separately from GitHub Pages; only its URL is entered in the portal.
