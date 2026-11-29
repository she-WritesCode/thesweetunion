import { defineEventHandler, readBody, createError } from "h3";
import { requireAdmin } from "~~/server/utils/require-admin";
import { sendWhatsApp, normalizeWhatsAppNumber } from "~~/dyrected/whatsapp";
import { renderThankYouTemplate, DEFAULT_THANK_YOU_TEMPLATE } from "~~/server/utils/thank-you-template";
import { diagnoseWhatsAppError } from "~~/server/utils/waha-errors";

export default defineEventHandler(async (event) => {
  await requireAdmin(event);

  const body = await readBody(event);
  const rawPhone = String(body?.phone || "").trim();
  const session = String(body?.session || "Bride").trim();
  const customTemplate = String(body?.customTemplate || DEFAULT_THANK_YOU_TEMPLATE);
  const guestName = String(body?.guestName || "Adun & Uche's Friend").trim();

  if (!rawPhone || normalizeWhatsAppNumber(rawPhone).length < 7) {
    throw createError({ statusCode: 400, message: "Please enter a valid WhatsApp phone number." });
  }

  const rendered = renderThankYouTemplate(customTemplate, { leadName: guestName });

  try {
    await sendWhatsApp({
      to: rawPhone,
      text: rendered,
      session,
    });
    return { success: true, message: rendered };
  } catch (err: any) {
    const diagnosed = diagnoseWhatsAppError(err, session, rawPhone);
    return {
      success: false,
      failureReason: diagnosed.failureReason,
      possibleSolution: diagnosed.possibleSolution,
      rawError: diagnosed.rawError,
    };
  }
});
