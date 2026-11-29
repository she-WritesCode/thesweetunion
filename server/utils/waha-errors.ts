export interface DiagnosedWhatsAppError {
  failureReason: string;
  possibleSolution: string;
  rawError: string;
}

/**
 * Translates raw WAHA / network / validation errors into clear, bride-friendly
 * explanations and actionable next steps.
 */
export function diagnoseWhatsAppError(
  err: unknown,
  sessionName: string,
  rawPhone: string,
): DiagnosedWhatsAppError {
  const rawError = err instanceof Error ? err.message : String(err || "Unknown error");
  const lower = rawError.toLowerCase();
  const deviceLabel = sessionName || "default";

  // 1. Missing or invalid phone number
  if (
    lower.includes("no phone number") ||
    lower.includes("invalid phone") ||
    lower.includes("too short") ||
    !rawPhone?.trim()
  ) {
    return {
      failureReason: "This guest does not have a valid WhatsApp phone number on file.",
      possibleSolution:
        "Open Guest Responses, add or fix their phone number (with country code, e.g. 08012345678 or +234...), then click Retry.",
      rawError,
    };
  }

  // 2. Number not registered on WhatsApp / bad chatId
  if (
    lower.includes("no lid for user") ||
    lower.includes("not registered") ||
    lower.includes("is not a whatsapp user") ||
    lower.includes("invalid chatid") ||
    lower.includes("number is not on whatsapp")
  ) {
    return {
      failureReason: `The number "${rawPhone}" does not appear to be registered on WhatsApp.`,
      possibleSolution:
        "Check the phone number for typos or a missing country code. If the number is correct, the guest may not have WhatsApp — try calling or texting them instead.",
      rawError,
    };
  }

  // 3. Session disconnected / QR needed / session stopped or failed
  if (
    lower.includes("scan_qr_code") ||
    lower.includes("stopped") ||
    lower.includes("not working") ||
    lower.includes("session") && (lower.includes("not found") || lower.includes("not started") || lower.includes("failed") || lower.includes("422") || lower.includes("404"))
  ) {
    return {
      failureReason: `WhatsApp device "${deviceLabel}" is not connected (needs QR scan or restart).`,
      possibleSolution: `Go to "WhatsApp Devices" at the top of this page, click "Connect / Scan QR" (or "Restart") on "${deviceLabel}", scan the QR code from WhatsApp → Linked Devices, then click Retry.`,
      rawError,
    };
  }

  // 4. Rate limiting / spam protection
  if (lower.includes("429") || lower.includes("rate limit") || lower.includes("too many requests") || lower.includes("spam")) {
    return {
      failureReason: "WhatsApp temporarily slowed down sending to protect the account.",
      possibleSolution:
        "Pause for 5–10 minutes, increase the delay between messages to 60–90 seconds, or switch to another connected WhatsApp device.",
      rawError,
    };
  }

  // 5. Server unreachable / timeout
  if (
    lower.includes("fetch failed") ||
    lower.includes("econnrefused") ||
    lower.includes("etimedout") ||
    lower.includes("timeout") ||
    lower.includes("502") ||
    lower.includes("503") ||
    lower.includes("504") ||
    lower.includes("waha_url")
  ) {
    return {
      failureReason: "Could not reach the WhatsApp server (temporary connection hiccup).",
      possibleSolution:
        "Wait 15–30 seconds and click Retry on this row. If every message fails this way, the WhatsApp server may be restarting.",
      rawError,
    };
  }

  // 6. Fallback
  return {
    failureReason: `Message could not be sent via "${deviceLabel}".`,
    possibleSolution: `Make sure "${deviceLabel}" still shows "Connected" at the top of the page and that the phone has internet access, then click Retry.`,
    rawError,
  };
}
