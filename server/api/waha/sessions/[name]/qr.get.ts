import { defineEventHandler, getRouterParam, getQuery, createError, setHeader } from "h3";
import { requireAdmin } from "~~/server/utils/require-admin";
import { getWahaConfig, wahaHeaders, mapWahaSession } from "~~/server/utils/waha-client";

export default defineEventHandler(async (event) => {
  await requireAdmin(event);
  setHeader(event, "Cache-Control", "no-store, no-cache, must-revalidate");

  const name = getRouterParam(event, "name");
  if (!name) {
    throw createError({ statusCode: 400, message: "Session name is required." });
  }

  const query = getQuery(event);
  const autoStart = query.autoStart === "true" || query.autoStart === "1";
  const { baseUrl, apiKey } = getWahaConfig();
  const encoded = encodeURIComponent(name);

  const infoRes = await fetch(`${baseUrl}/api/sessions/${encoded}`, {
    headers: wahaHeaders(apiKey),
  });
  if (!infoRes.ok) {
    throw createError({
      statusCode: infoRes.status || 404,
      message: `WhatsApp device "${name}" was not found.`,
    });
  }

  let sessionData: any = await infoRes.json();

  if (autoStart && (sessionData.status === "STOPPED" || sessionData.status === "FAILED")) {
    const endpoint = sessionData.status === "FAILED" ? "restart" : "start";
    const startRes = await fetch(`${baseUrl}/api/sessions/${encoded}/${endpoint}`, {
      method: "POST",
      headers: wahaHeaders(apiKey),
    });
    if (startRes.ok) {
      sessionData = await startRes.json().catch(() => sessionData);
    }
  }

  const mapped = mapWahaSession(sessionData);
  if (mapped.isConnected) {
    return {
      ...mapped,
      qrDataUrl: null,
    };
  }

  // Fetch QR PNG if waiting for QR scan
  let qrDataUrl: string | null = null;
  if (mapped.status === "SCAN_QR_CODE") {
    const qrRes = await fetch(`${baseUrl}/api/${encoded}/auth/qr`, {
      headers: {
        Accept: "image/png",
        ...(apiKey ? { "X-Api-Key": apiKey } : {}),
      },
    });
    if (qrRes.ok) {
      const contentType = qrRes.headers.get("content-type") || "image/png";
      const buf = Buffer.from(await qrRes.arrayBuffer());
      qrDataUrl = `data:${contentType};base64,${buf.toString("base64")}`;
    }
  }

  return {
    ...mapped,
    qrDataUrl,
  };
});
