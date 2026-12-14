const SITE_ORIGIN = "https://wqer2141.github.io";
const MODEL = "gemini-3.8-flash";
const TUTOR_INSTRUCTIONS =
  "You are a clear, patient homework tutor for a student. Help the student understand the topic and work through problems step by step. For math and science, show the method and check the result. For writing, help brainstorm, outline, and revise rather than writing work to submit as-is. Be accurate, age-appropriate, and focused. If you are uncertain, say so. Do not claim to browse the internet.";

function responseJson(data, status, origin) {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Vary": "Origin",
  };
  if (origin === SITE_ORIGIN) {
    headers["Access-Control-Allow-Origin"] = SITE_ORIGIN;
    headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS";
    headers["Access-Control-Allow-Headers"] = "Content-Type";
    headers["Access-Control-Max-Age"] = "86400";
  }
  return new Response(JSON.stringify(data), { status, headers });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    if (origin !== SITE_ORIGIN) {
      return responseJson({ error: "This site is not allowed to use the helper." }, 403);
    }

    const url = new URL(request.url);
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": SITE_ORIGIN,
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
          "Access-Control-Max-Age": "86400",
          "Vary": "Origin",
        },
      });
    }

    if (url.pathname === "/health" && request.method === "GET") {
      return responseJson({ ok: true, configured: Boolean(env.GEMINI_API_KEY) }, 200, origin);
    }

    if (url.pathname !== "/chat" || request.method !== "POST") {
      return responseJson({ error: "Not found." }, 404, origin);
    }

    if (request.headers.get("Content-Length") && Number(request.headers.get("Content-Length")) > 22000) {
      return responseJson({ error: "That chat is too large. Clear the conversation and try again." }, 413, origin);
    }

    const clientIp = request.headers.get("CF-Connecting-IP") || "unknown";
    const { success } = await env.GEMINI_RATE_LIMITER.limit({ key: `${origin}:${clientIp}` });
    if (!success) {
      return responseJson({ error: "Too many requests. Wait a minute and try again." }, 429, origin);
    }

    if (!env.GEMINI_API_KEY) {
      return responseJson({ error: "The Gemini key has not been configured on the Worker." }, 503, origin);
    }

    let body;
    try {
      const rawBody = await request.text();
      if (rawBody.length > 22000) {
        return responseJson({ error: "That chat is too large. Clear the conversation and try again." }, 413, origin);
      }
      body = JSON.parse(rawBody);
    } catch {
      return responseJson({ error: "The request was not valid JSON." }, 400, origin);
    }

    if (!Array.isArray(body.messages) || body.messages.length < 1 || body.messages.length > 8) {
      return responseJson({ error: "Send up to eight recent messages." }, 400, origin);
    }

    const contents = [];
    for (const message of body.messages) {
      if (!message || !["user", "assistant"].includes(message.role) ||
          typeof message.text !== "string" || message.text.trim().length < 1 || message.text.length > 3000) {
        return responseJson({ error: "A chat message was too long or invalid." }, 400, origin);
      }
      contents.push({
        role: message.role === "assistant" ? "model" : "user",
        parts: [{ text: message.text.trim() }],
      });
    }

    if (contents[contents.length - 1].role !== "user") {
      return responseJson({ error: "The latest message must be a question." }, 400, origin);
    }

    let upstream;
    try {
      upstream = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": env.GEMINI_API_KEY,
          },
          body: JSON.stringify({
            system_instruction: { parts: [{ text: TUTOR_INSTRUCTIONS }] },
            contents,
            generationConfig: { temperature: 0.35, maxOutputTokens: 700 },
          }),
        },
      );
    } catch {
      return responseJson({ error: "Gemini could not be reached. Try again shortly." }, 502, origin);
    }

    if (!upstream.ok) {
      const status = upstream.status === 429 ? 429 : 502;
      const message = upstream.status === 429
        ? "Gemini is busy or its usage limit was reached. Try again later."
        : "Gemini could not finish the request. Check the API key and model access.";
      return responseJson({ error: message }, status, origin);
    }

    const result = await upstream.json().catch(() => null);
    const text = result?.candidates?.[0]?.content?.parts
      ?.filter((part) => typeof part.text === "string")
      .map((part) => part.text)
      .join("")
      .trim();
    if (!text) {
      return responseJson({ error: "Gemini did not return a text answer. Try rephrasing the question." }, 502, origin);
    }

    return responseJson({ text }, 200, origin);
  },
};
