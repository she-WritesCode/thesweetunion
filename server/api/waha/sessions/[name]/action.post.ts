import { defineEventHandler, getRouterParam, readBody, createError } from "h3";
import { requireAdmin } from "~~/server/utils/require-admin";
import { getWahaConfig, wahaHeaders, mapWahaSession } from "~~/server/utils/waha-client";

const ALLOWED_ACTIONS = new Set(["start", "stop", "restart", "logout"]);

export default defineEventHandler(async (event) => {
  await requireAdmin(event);

  const name = getRouterParam(event, "name");
  const body = await readBody(event);
  const action = String(body?.action || "").toLowerCase();

  if (!name) {
    throw createError({ statusCode: 400, message: "Session name is required." });
  }
  if (!ALLOWED_ACTIONS.has(action)) {
    throw createError({ statusCode: 400, message: "Invalid action. Allowed: start, stop, restart, logout." });
  }

  const { baseUrl, apiKey } = getWahaConfig();
  const res = await fetch(`${baseUrl}/api/sessions/${encodeURIComponent(name)}/${action}`, {
    method: "POST",
    headers: wahaHeaders(apiKey),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw createError({
      statusCode: res.status || 500,
      message: data?.message || `Failed to ${action} device "${name}".`,
    });
  }

  return {
    success: true,
    session: data?.name ? mapWahaSession(data) : { name, status: action === "stop" ? "STOPPED" : "STARTING" },
  };
});
