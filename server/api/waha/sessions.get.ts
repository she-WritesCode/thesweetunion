import { defineEventHandler, setHeader } from "h3";
import { requireAdmin } from "~~/server/utils/require-admin";
import { fetchWahaSessions, getWahaConfig, wahaHeaders } from "~~/server/utils/waha-client";

export default defineEventHandler(async (event) => {
  await requireAdmin(event);
  setHeader(event, "Cache-Control", "no-store, no-cache, must-revalidate");

  try {
    const { baseUrl, apiKey } = getWahaConfig();
    const [sessions, versionRes] = await Promise.all([
      fetchWahaSessions(),
      fetch(`${baseUrl}/api/version`, { headers: wahaHeaders(apiKey) }).catch(() => null),
    ]);

    let versionInfo: any = null;
    if (versionRes?.ok) {
      versionInfo = await versionRes.json().catch(() => null);
    }

    return {
      reachable: true,
      supportsMultipleSessions: true,
      version: versionInfo?.version || null,
      tier: versionInfo?.tier || null,
      sessions,
    };
  } catch (err: any) {
    return {
      reachable: false,
      supportsMultipleSessions: true,
      error: err?.message || "Could not reach WhatsApp server.",
      sessions: [],
    };
  }
});
