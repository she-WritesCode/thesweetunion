import { defineEventHandler, readBody, createError } from "h3";
import { requireAdmin } from "~~/server/utils/require-admin";
import {
  getWahaConfig,
  wahaHeaders,
  sanitizeSessionName,
  mapWahaSession,
} from "~~/server/utils/waha-client";

export default defineEventHandler(async (event) => {
  await requireAdmin(event);

  const body = await readBody(event);
  const rawName = String(body?.name || "");
  const name = sanitizeSessionName(rawName);

  if (!name || name.length < 2) {
    throw createError({
      statusCode: 400,
      message: "Please enter a device name (at least 2 letters or numbers, e.g. BridesPhone).",
    });
  }

  const { baseUrl, apiKey } = getWahaConfig();

  // Check if session already exists
  const existingRes = await fetch(`${baseUrl}/api/sessions/${encodeURIComponent(name)}`, {
    headers: wahaHeaders(apiKey),
  });

  if (existingRes.ok) {
    const existing = await existingRes.json();
    // If stopped or failed, start it so it's ready for QR scan
    if (existing?.status === "STOPPED" || existing?.status === "FAILED") {
      const startRes = await fetch(`${baseUrl}/api/sessions/${encodeURIComponent(name)}/start`, {
        method: "POST",
        headers: wahaHeaders(apiKey),
      });
      if (startRes.ok) {
        const started = await startRes.json();
        return { success: true, created: false, session: mapWahaSession(started) };
      }
    }
    return { success: true, created: false, session: mapWahaSession(existing) };
  }

  // Create & start new session
  const createRes = await fetch(`${baseUrl}/api/sessions`, {
    method: "POST",
    headers: wahaHeaders(apiKey, { "Content-Type": "application/json" }),
    body: JSON.stringify({
      name,
      start: true,
      config: {
        client: {
          deviceName: "TheSweetUnion",
          browserName: "Chrome",
        },
      },
    }),
  });

  const payload = await createRes.json().catch(() => ({}));
  if (!createRes.ok) {
    throw createError({
      statusCode: createRes.status || 500,
      message: payload?.message || `Could not create WhatsApp device "${name}".`,
    });
  }

  return {
    success: true,
    created: true,
    session: mapWahaSession(payload),
  };
});
