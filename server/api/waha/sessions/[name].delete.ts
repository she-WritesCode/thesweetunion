import { defineEventHandler, getRouterParam, createError } from "h3";
import { requireAdmin } from "~~/server/utils/require-admin";
import { getWahaConfig, wahaHeaders } from "~~/server/utils/waha-client";

export default defineEventHandler(async (event) => {
  await requireAdmin(event);

  const name = getRouterParam(event, "name");
  if (!name) {
    throw createError({ statusCode: 400, message: "Session name is required." });
  }
  if (name === "default") {
    throw createError({ statusCode: 400, message: 'The "default" session cannot be deleted.' });
  }

  const { baseUrl, apiKey } = getWahaConfig();
  const res = await fetch(`${baseUrl}/api/sessions/${encodeURIComponent(name)}`, {
    method: "DELETE",
    headers: wahaHeaders(apiKey),
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw createError({
      statusCode: res.status || 500,
      message: data?.message || `Could not delete device "${name}".`,
    });
  }

  return { success: true };
});
