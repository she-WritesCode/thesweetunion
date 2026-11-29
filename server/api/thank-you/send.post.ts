import { defineEventHandler, readBody, createError } from "h3";
import { createClient } from "@dyrected/sdk";
import { requireAdmin } from "~~/server/utils/require-admin";
import { sendWhatsApp, normalizeWhatsAppNumber } from "~~/dyrected/whatsapp";
import { renderThankYouTemplate, DEFAULT_THANK_YOU_TEMPLATE } from "~~/server/utils/thank-you-template";
import { diagnoseWhatsAppError } from "~~/server/utils/waha-errors";
import { fetchWahaSessions } from "~~/server/utils/waha-client";

export default defineEventHandler(async (event) => {
  await requireAdmin(event);

  const body = await readBody(event);
  const guestId = String(body?.guestId || body?.rsvpId || "").trim();
  const targetSession = String(body?.session || "Bride").trim();
  const customTemplate = typeof body?.customTemplate === "string" ? body.customTemplate : "";

  if (!guestId) {
    throw createError({ statusCode: 400, message: "guestId is required." });
  }

  const config = useRuntimeConfig();
  const client = createClient({
    baseUrl: config.dyrectedUrl,
    apiKey: config.dyrectedApiKey,
  });

  const res = await client.collection("rsvp_records").find({
    where: { id: { equals: guestId } },
    limit: 1,
    depth: 1,
  });
  const rsvp = res.docs?.[0] as any;
  if (!rsvp) {
    throw createError({ statusCode: 404, message: "Guest RSVP record not found." });
  }

  let templateToUse = customTemplate.trim();
  if (!templateToUse) {
    try {
      const settings = (await client.global("site_settings").get()) as any;
      const cfg =
        typeof settings?.thankYouCampaignConfig === "string"
          ? JSON.parse(settings.thankYouCampaignConfig)
          : settings?.thankYouCampaignConfig;
      if (cfg?.messageTemplate) {
        templateToUse = String(cfg.messageTemplate).trim();
      }
    } catch {
      // fallback
    }
  }
  if (!templateToUse) {
    templateToUse = DEFAULT_THANK_YOU_TEMPLATE;
  }

  const leadName = String(rsvp.leadName || "Guest").trim();
  const groupName = typeof rsvp.group === "object" ? String(rsvp.group?.name || "") : "";
  const rawPhone = String(rsvp.leadPhone || "").trim();
  const normalizedPhone = normalizeWhatsAppNumber(rawPhone);
  const renderedMessage = renderThankYouTemplate(templateToUse, {
    leadName,
    spouseName: rsvp.spouseName,
    hasSpouse: Boolean(rsvp.hasSpouse),
  });

  const attemptedAt = new Date().toISOString();
  let status: "sent" | "failed" = "sent";
  let failureReason = "";
  let possibleSolution = "";
  let rawError = "";

  try {
    if (!rawPhone || normalizedPhone.length < 7) {
      throw new Error("No phone number on record or phone number is too short.");
    }

    // Check session state so we can give a crystal-clear reason if disconnected
    const sessions = await fetchWahaSessions().catch(() => null);
    if (sessions) {
      const matched = sessions.find((s) => s.name === targetSession);
      if (!matched) {
        throw new Error(`Session "${targetSession}" not found on WAHA server.`);
      }
      if (!matched.isConnected) {
        throw new Error(`Session "${targetSession}" status is ${matched.status} (not WORKING).`);
      }
    }

    await sendWhatsApp({
      to: rawPhone,
      text: renderedMessage,
      session: targetSession,
    });
  } catch (err: any) {
    status = "failed";
    const diagnosed = diagnoseWhatsAppError(err, targetSession, rawPhone);
    failureReason = diagnosed.failureReason;
    possibleSolution = diagnosed.possibleSolution;
    rawError = diagnosed.rawError;
  }

  // Always persist a row in thank_you_logs for every send attempt
  const createdLog = (await client.collection("thank_you_logs").create({
    guestName: leadName,
    rsvpRecord: guestId,
    guestId,
    groupName,
    phone: rawPhone,
    normalizedPhone,
    sessionName: targetSession,
    status,
    message: renderedMessage,
    failureReason,
    possibleSolution,
    rawError,
    attemptedAt,
  })) as any;

  const logEntry = {
    id: String(createdLog?.id || `${guestId}-${Date.now()}`),
    guestId,
    guestName: leadName,
    groupName,
    phone: rawPhone,
    normalizedPhone,
    sessionName: targetSession,
    status,
    message: renderedMessage,
    failureReason,
    possibleSolution,
    rawError,
    attemptedAt,
  };

  return {
    success: status === "sent",
    log: logEntry,
  };
});
