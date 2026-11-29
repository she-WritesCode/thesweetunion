import { defineEventHandler, readBody } from "h3";
import { createClient } from "@dyrected/sdk";
import { requireAdmin } from "~~/server/utils/require-admin";

export default defineEventHandler(async (event) => {
  await requireAdmin(event);

  const body = await readBody(event);
  const config = useRuntimeConfig();
  const client = createClient({
    baseUrl: config.dyrectedUrl,
    apiKey: config.dyrectedApiKey,
  });

  const currentSettings = (await client.global("site_settings").get().catch(() => ({}))) as any;
  let existing = currentSettings?.thankYouCampaignConfig || {};
  if (typeof existing === "string") {
    try {
      existing = JSON.parse(existing);
    } catch {
      existing = {};
    }
  }

  const nextConfig = {
    ...existing,
    ...(body?.messageTemplate !== undefined ? { messageTemplate: String(body.messageTemplate) } : {}),
    ...(Array.isArray(body?.selectedSessions) ? { selectedSessions: body.selectedSessions } : {}),
    ...(typeof body?.delaySeconds === "number" ? { delaySeconds: body.delaySeconds } : {}),
  };

  await client.global("site_settings").update({
    thankYouCampaignConfig: nextConfig,
  });

  return { success: true, config: nextConfig };
});
