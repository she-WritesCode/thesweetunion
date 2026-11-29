import { defineEventHandler, setHeader } from "h3";
import { createClient } from "@dyrected/sdk";
import { requireAdmin } from "~~/server/utils/require-admin";
import { fetchAllDocs } from "~~/server/utils/fetch-all";
import { fetchWahaSessions } from "~~/server/utils/waha-client";
import { DEFAULT_THANK_YOU_TEMPLATE } from "~~/server/utils/thank-you-template";

export default defineEventHandler(async (event) => {
  await requireAdmin(event);
  setHeader(event, "Cache-Control", "no-store, no-cache, must-revalidate");

  const config = useRuntimeConfig();
  const client = createClient({
    baseUrl: config.dyrectedUrl,
    apiKey: config.dyrectedApiKey,
  });

  const [sessionsResult, recordsList, logsList, settingsRes] = await Promise.all([
    fetchWahaSessions()
      .then((sessions) => ({ reachable: true, sessions, error: null as string | null }))
      .catch((err: any) => ({
        reachable: false,
        sessions: [] as any[],
        error: err?.message || "Could not reach WhatsApp server.",
      })),
    fetchAllDocs(client, "rsvp_records", { depth: 1 }),
    fetchAllDocs(client, "thank_you_logs", { depth: 0 }).catch(() => []),
    client
      .global("site_settings")
      .get()
      .catch(() => null),
  ]);

  let savedConfig: any = (settingsRes as any)?.thankYouCampaignConfig || {};
  if (typeof savedConfig === "string") {
    try {
      savedConfig = JSON.parse(savedConfig);
    } catch {
      savedConfig = {};
    }
  }
  if (!savedConfig || typeof savedConfig !== "object") {
    savedConfig = {};
  }

  // Sort logs newest first
  const logs = [...logsList]
    .sort((a: any, b: any) => {
      const ta = new Date(a?.attemptedAt || a?.createdAt || 0).getTime();
      const tb = new Date(b?.attemptedAt || b?.createdAt || 0).getTime();
      return tb - ta;
    })
    .map((l: any) => ({
      id: String(l.id),
      guestId: l.guestId ? String(l.guestId) : typeof l.rsvpRecord === "object" ? String(l.rsvpRecord?.id || "") : String(l.rsvpRecord || ""),
      guestName: String(l.guestName || "Guest"),
      groupName: String(l.groupName || ""),
      phone: String(l.phone || ""),
      normalizedPhone: String(l.normalizedPhone || ""),
      sessionName: String(l.sessionName || ""),
      status: l.status === "sent" ? "sent" : "failed",
      message: String(l.message || ""),
      failureReason: String(l.failureReason || ""),
      possibleSolution: String(l.possibleSolution || ""),
      rawError: String(l.rawError || ""),
      attemptedAt: l.attemptedAt || l.createdAt || null,
    }));

  // Map guest latest status from logs
  const latestLogByGuest = new Map<string, any>();
  const sentGuestIds = new Set<string>();
  for (const log of logs) {
    if (!log.guestId) continue;
    if (!latestLogByGuest.has(log.guestId)) {
      latestLogByGuest.set(log.guestId, log);
    }
    if (log.status === "sent") {
      sentGuestIds.add(log.guestId);
    }
  }

  const guests = recordsList
    .filter((r: any) => r && (r.attending === true || r.attending === "true"))
    .map((r: any) => {
      const id = String(r.id);
      const groupName = typeof r.group === "object" ? String(r.group?.name || "") : "";
      const latest = latestLogByGuest.get(id) || null;
      return {
        id,
        leadName: String(r.leadName || "Guest"),
        leadPhone: String(r.leadPhone || ""),
        hasSpouse: Boolean(r.hasSpouse),
        spouseName: String(r.spouseName || ""),
        groupName,
        checkedIn: Boolean(r.checkedIn === true || r.checkedIn === "true"),
        thankYouSent: sentGuestIds.has(id),
        lastAttemptStatus: latest?.status || null,
        lastAttemptAt: latest?.attemptedAt || null,
        lastFailureReason: latest?.status === "failed" ? latest.failureReason : null,
      };
    });

  return {
    wahaReachable: sessionsResult.reachable,
    wahaError: sessionsResult.error,
    sessions: sessionsResult.sessions,
    guests,
    logs,
    defaultTemplate: DEFAULT_THANK_YOU_TEMPLATE,
    config: {
      messageTemplate: savedConfig.messageTemplate || DEFAULT_THANK_YOU_TEMPLATE,
      selectedSessions: Array.isArray(savedConfig.selectedSessions) ? savedConfig.selectedSessions : [],
      delaySeconds: typeof savedConfig.delaySeconds === "number" ? savedConfig.delaySeconds : 30,
    },
  };
});
