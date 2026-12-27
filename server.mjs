import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL(".", import.meta.url)));
const port = Number(process.env.PORT || 4173);
const geminiModel = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const maxBodyBytes = 22 * 1024 * 1024;
const maxAttachmentBytes = 14 * 1024 * 1024;
const maxAttachments = 8;
const maxHistoryItems = 12;
const allowedOrigins = new Set([
  `http://localhost:${port}`,
  `http://127.0.0.1:${port}`,
]);
const mimeTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
};
const supportedAttachmentTypes = new Set([
  "application/pdf",
  "application/json",
  "text/plain",
  "text/csv",
  "image/jpeg",
  "image/png",
  "image/webp",
  "audio/aac",
  "audio/flac",
  "audio/m4a",
  "audio/mp3",
  "audio/mp4",
  "audio/mpeg",
  "audio/ogg",
  "audio/wav",
  "audio/webm",
  "audio/x-wav",
  "video/3gpp",
  "video/avi",
  "video/mp4",
  "video/mov",
  "video/mpeg",
  "video/mpg",
  "video/quicktime",
  "video/webm",
  "video/wmv",
  "video/x-flv",
]);
const requestWindows = new Map();

function sendJson(response, status, body) {
  response.writeHead(status, {
    "Cache-Control": "no-store",
    "Content-Type": "application/json; charset=utf-8",
    "X-Content-Type-Options": "nosniff",
  });
  response.end(JSON.stringify(body));
}

function requestError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

async function readJsonBody(request) {
  const chunks = [];
  let byteLength = 0;
  let tooLarge = false;

  for await (const chunk of request) {
    byteLength += chunk.length;
    if (byteLength > maxBodyBytes) {
      tooLarge = true;
      chunks.length = 0;
      continue;
    }
    chunks.push(chunk);
  }

  if (tooLarge) throw requestError(413, "The request is too large.");

  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw requestError(400, "The request body must be valid JSON.");
  }
}

function checkRateLimit(request) {
  const now = Date.now();
  const key = request.socket.remoteAddress || "unknown";
  const windowStart = now - 60_000;
  const recentRequests = (requestWindows.get(key) || []).filter((time) => time > windowStart);

  if (recentRequests.length >= 20) {
    requestWindows.set(key, recentRequests);
    throw requestError(429, "Too many messages. Please wait a minute and try again.");
  }

  recentRequests.push(now);
  requestWindows.set(key, recentRequests);
}

async function verifyFirebaseUser(request, origin) {
  const firebaseApiKey = process.env.FIREBASE_API_KEY;
  if (!firebaseApiKey) {
    throw requestError(503, "The server is missing FIREBASE_API_KEY configuration.");
  }

  const authorization = request.headers.authorization || "";
  const tokenMatch = authorization.match(/^Bearer ([^\s]+)$/);
  if (!tokenMatch) throw requestError(401, "Sign in to use AI Mentor.");

  const response = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Referer: `${origin}/`,
      },
      body: JSON.stringify({ idToken: tokenMatch[1] }),
      signal: AbortSignal.timeout(10_000),
    }
  );

  if (!response.ok) throw requestError(401, "Your sign-in has expired. Please sign in again.");

  const result = await response.json();
  const user = result.users?.[0];
  if (!user) throw requestError(401, "Your sign-in could not be verified.");
  if (!user.emailVerified) throw requestError(403, "Verify your email before using AI Mentor.");
}

function validateMessage(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw requestError(400, "The request body is invalid.");
  }

  const message = typeof payload.message === "string" ? payload.message.trim() : "";
  const attachments = payload.attachments ?? [];
  const history = payload.history ?? [];
  if (!Array.isArray(attachments) || attachments.length > maxAttachments) {
    throw requestError(400, `Attach no more than ${maxAttachments} files at once.`);
  }
  if (!Array.isArray(history) || history.length > maxHistoryItems) {
    throw requestError(400, "This conversation is too long. Start a new chat to continue.");
  }
  if (!message && attachments.length === 0) {
    throw requestError(400, "Enter a message or attach a file.");
  }
  if (message.length > 2000) throw requestError(400, "Messages are limited to 2,000 characters.");

  const parts = [{ text: message || "Please analyze the attached study material and help me understand it." }];
  let totalAttachmentBytes = 0;

  for (const item of attachments) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw requestError(400, "One of the attachments is invalid.");
    }
    if (typeof item.name !== "string" || !item.name.trim() || item.name.length > 255) {
      throw requestError(400, "An attachment has an invalid file name.");
    }

    const mimeType = typeof item.mimeType === "string" ? item.mimeType.toLowerCase() : "";
    if (!supportedAttachmentTypes.has(mimeType)) {
      throw requestError(415, `Gemini does not support this attachment type: ${item.name}.`);
    }

    if (typeof item.data !== "string"
      || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(item.data)
      || item.data.length === 0) {
      throw requestError(400, `The attachment data for ${item.name} is invalid.`);
    }

    const decodedBytes = Buffer.byteLength(item.data, "base64");
    totalAttachmentBytes += decodedBytes;
    if (totalAttachmentBytes > maxAttachmentBytes) {
      throw requestError(413, "Attachments must total 14 MB or less.");
    }

    parts.push({ text: `Attached file: ${item.name}` });
    parts.push({
      inlineData: {
        mimeType: mimeType === "application/json" ? "text/plain" : mimeType,
        data: item.data,
      },
    });
  }

  const contents = [];
  for (const item of history) {
    if (!item || !["user", "model"].includes(item.role)
      || typeof item.text !== "string" || item.text.length > 6000) {
      throw requestError(400, "The conversation history is invalid.");
    }
    contents.push({ role: item.role, parts: [{ text: item.text }] });
  }
  contents.push({ role: "user", parts });

  return {
    systemInstruction: {
      parts: [{
        text: "You are AI Study Mentor, an encouraging and accurate study coach. Explain concepts clearly, guide learners with useful questions, and help them learn rather than simply doing graded work for them. When a user shares study material, base your response on it and say when something is unclear.",
      }],
    },
    contents,
    generationConfig: { temperature: 0.6, maxOutputTokens: 2048 },
  };
}

async function handleMentorApi(request, response) {
  try {
    const origin = request.headers.origin;
    if (!allowedOrigins.has(origin)) {
      throw requestError(403, "This request origin is not allowed.");
    }
    if (request.headers["content-type"]?.split(";")[0] !== "application/json") {
      throw requestError(415, "Send the request as JSON.");
    }
    if (!process.env.GEMINI_API_KEY) {
      throw requestError(503, "AI Mentor is not configured. Set GEMINI_API_KEY in the server environment.");
    }

    checkRateLimit(request);
    await verifyFirebaseUser(request, origin);
    const payload = await readJsonBody(request);
    const geminiRequest = validateMessage(payload);
    const geminiResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(geminiModel)}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": process.env.GEMINI_API_KEY,
        },
        body: JSON.stringify(geminiRequest),
        signal: AbortSignal.timeout(120_000),
      }
    );

    if (!geminiResponse.ok) {
      console.error(`Gemini API returned HTTP ${geminiResponse.status}.`);
      if (geminiResponse.status === 429) {
        throw requestError(429, "Gemini is busy or the API quota has been reached. Try again later.");
      }
      if (geminiResponse.status === 400 || geminiResponse.status === 404) {
        throw requestError(502, "Gemini rejected the request. Check the API key, model, and attachment type.");
      }
      throw requestError(502, "Gemini could not complete the request. Please try again.");
    }

    const result = await geminiResponse.json();
    const answer = result.candidates?.[0]?.content?.parts
      ?.map((part) => part.text || "")
      .join("")
      .trim();
    if (!answer) {
      throw requestError(502, "Gemini returned no text. Try rephrasing or removing an attachment.");
    }

    sendJson(response, 200, { answer });
  } catch (error) {
    if (error.name === "TimeoutError" || error.name === "AbortError") {
      sendJson(response, 504, { error: "The request timed out. Please try again." });
      return;
    }
    if (error instanceof SyntaxError) {
      sendJson(response, 502, { error: "Gemini returned an unreadable response." });
      return;
    }
    if (error.status) {
      sendJson(response, error.status, { error: error.message });
      return;
    }
    console.error("AI Mentor request failed:", error.message);
    sendJson(response, 502, { error: "AI Mentor could not reach Gemini. Check your connection and try again." });
  }
}

async function handleStaticRequest(request, response, pathname) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" }).end("Method not allowed");
    return;
  }

  const relativePath = pathname === "/" ? "index.html" : pathname.slice(1);
  const filePath = resolve(root, relativePath);
  if (filePath !== root && !filePath.startsWith(`${root}${sep}`)) {
    response.writeHead(403).end("Forbidden");
    return;
  }

  try {
    const file = await stat(filePath);
    if (!file.isFile()) {
      response.writeHead(404).end("Not found");
      return;
    }

    response.writeHead(200, {
      "Cache-Control": "no-store",
      "Content-Length": file.size,
      "Content-Type": mimeTypes[extname(filePath).toLowerCase()] || "application/octet-stream",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
    });

    if (request.method === "HEAD") {
      response.end();
      return;
    }

    createReadStream(filePath).pipe(response);
  } catch (error) {
    if (error.code === "ENOENT" || error.code === "ENOTDIR") {
      response.writeHead(404).end("Not found");
      return;
    }
    console.error("Could not serve requested file:", error);
    if (!response.headersSent) response.writeHead(500).end("Internal server error");
    else response.destroy(error);
  }
}

const server = createServer(async (request, response) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
  } catch {
    response.writeHead(400).end("Bad request");
    return;
  }

  if (pathname === "/api/mentor") {
    if (request.method !== "POST") {
      response.writeHead(405, { Allow: "POST" }).end("Method not allowed");
      return;
    }
    await handleMentorApi(request, response);
    return;
  }

  await handleStaticRequest(request, response, pathname);
});

server.listen(port, "127.0.0.1", () => {
  console.log(`AI Study Mentor is running at http://localhost:${port}`);
});
