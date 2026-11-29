<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from "vue";
import { adminAuthHeaders } from "~/utils/admin-auth";

interface WahaSession {
  name: string;
  status: string;
  phone: string | null;
  pushName: string;
  isConnected: boolean;
}

interface GuestItem {
  id: string;
  leadName: string;
  leadPhone: string;
  hasSpouse: boolean;
  spouseName: string;
  groupName: string;
  checkedIn: boolean;
  thankYouSent: boolean;
  lastAttemptStatus: "sent" | "failed" | null;
  lastAttemptAt: string | null;
  lastFailureReason: string | null;
}

interface SendLogRow {
  id: string;
  guestId: string;
  guestName: string;
  groupName: string;
  phone: string;
  normalizedPhone: string;
  sessionName: string;
  status: "sent" | "failed";
  message: string;
  failureReason: string;
  possibleSolution: string;
  rawError: string;
  attemptedAt: string;
}

const loading = ref(true);
const loadError = ref("");

// WAHA Devices / Sessions
const wahaReachable = ref(true);
const wahaError = ref("");
const sessions = ref<WahaSession[]>([]);
const activeSendingSessions = ref<string[]>([]);
const newDeviceName = ref("");
const addingDevice = ref(false);
const deviceActionBusy = ref<Record<string, boolean>>({});
const deviceNotice = ref("");
const deviceError = ref("");

// QR Modal State
const qrModalOpen = ref(false);
const qrSessionName = ref("");
const qrStatus = ref("");
const qrDataUrl = ref<string | null>(null);
const qrConnectedPhone = ref<string | null>(null);
const qrLoading = ref(false);
const qrError = ref("");
let qrPollTimer: ReturnType<typeof setInterval> | null = null;

// Guests & Logs
const guests = ref<GuestItem[]>([]);
const logs = ref<SendLogRow[]>([]);

// Template & Settings
const messageTemplate = ref("");
const defaultTemplate = ref("");
const delaySeconds = ref(45);
const savingSettings = ref(false);
const settingsSavedMsg = ref("");

// Test Send
const testPhone = ref("");
const testSession = ref("");
const sendingTest = ref(false);
const testResult = ref<{
  success: boolean;
  failureReason?: string;
  possibleSolution?: string;
} | null>(null);

// Campaign Runner
const audienceFilter = ref<"pending" | "checked_in_pending" | "failed" | "all">("pending");
const campaignState = ref<"idle" | "running" | "paused" | "finished">("idle");
const queueSnapshot = ref<GuestItem[]>([]);
const queueIndex = ref(0);
const countdownSeconds = ref(0);
const sendingGuestId = ref<string | null>(null);
let campaignTimer: ReturnType<typeof setInterval> | null = null;
let roundRobinCursor = 0;

// Logs Table UI
const logFilter = ref<"all" | "failed" | "sent">("all");
const logSearch = ref("");
const expandedMessages = ref<Record<string, boolean>>({});
const expandedRawErrors = ref<Record<string, boolean>>({});
const retryingLogId = ref<string | null>(null);
const retrySessionOverride = ref<Record<string, string>>({});

// Queue preview toggle
const showQueueList = ref(false);

// Collapsible sections
const section1Open = ref(true);
const section2Open = ref(true);
const section3Open = ref(true);

const connectedSessions = computed(() => sessions.value.filter((s) => s.isConnected));

const effectiveSendingSessions = computed(() => {
  const connectedNames = new Set(connectedSessions.value.map((s) => s.name));
  const chosen = activeSendingSessions.value.filter((name) => connectedNames.has(name));
  if (chosen.length > 0) return chosen;
  return connectedSessions.value.map((s) => s.name);
});

const sentGuestCount = computed(() => guests.value.filter((g) => g.thankYouSent).length);
const pendingGuestCount = computed(() => guests.value.filter((g) => !g.thankYouSent).length);
const failedLogCount = computed(() => logs.value.filter((l) => l.status === "failed").length);
const sentLogCount = computed(() => logs.value.filter((l) => l.status === "sent").length);

const filteredQueue = computed(() => {
  if (audienceFilter.value === "pending") {
    return guests.value.filter((g) => !g.thankYouSent);
  }
  if (audienceFilter.value === "checked_in_pending") {
    return guests.value.filter((g) => g.checkedIn && !g.thankYouSent);
  }
  if (audienceFilter.value === "failed") {
    return guests.value.filter((g) => !g.thankYouSent && g.lastAttemptStatus === "failed");
  }
  return guests.value;
});

const filteredLogs = computed(() => {
  const q = logSearch.value.trim().toLowerCase();
  return logs.value.filter((l) => {
    if (logFilter.value !== "all" && l.status !== logFilter.value) return false;
    if (!q) return true;
    return (
      l.guestName.toLowerCase().includes(q) ||
      l.phone.toLowerCase().includes(q) ||
      l.groupName.toLowerCase().includes(q) ||
      l.sessionName.toLowerCase().includes(q) ||
      l.failureReason.toLowerCase().includes(q)
    );
  });
});

const previewText = computed(() => {
  const sample = filteredQueue.value[0] || guests.value[0];
  const name = sample
    ? sample.hasSpouse && sample.spouseName
      ? `${sample.leadName} & ${sample.spouseName}`
      : sample.leadName
    : "Tunde & Amaka";
  return (messageTemplate.value || "").replace(/\[Greeting[^\]]*\]/gi, `Hi ${name}!`).replace(/\[Guest Name\]/gi, name);
});

function pickNextSession(): string {
  const pool = effectiveSendingSessions.value;
  if (pool.length === 0) {
    return sessions.value[0]?.name || "Bride";
  }
  const chosen = pool[roundRobinCursor % pool.length];
  roundRobinCursor += 1;
  return chosen;
}

function statusBadgeClass(status: string) {
  if (status === "WORKING") return "bg-emerald-100 text-emerald-800 border-emerald-200";
  if (status === "SCAN_QR_CODE") return "bg-amber-100 text-amber-800 border-amber-200";
  if (status === "STARTING") return "bg-blue-100 text-blue-800 border-blue-200";
  return "bg-rose-100 text-rose-800 border-rose-200";
}

function statusLabel(status: string) {
  if (status === "WORKING") return "Connected";
  if (status === "SCAN_QR_CODE") return "Needs QR Scan";
  if (status === "STARTING") return "Starting...";
  if (status === "STOPPED") return "Stopped";
  if (status === "FAILED") return "Disconnected";
  return status;
}

function formatTime(iso: string | null) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

async function fetchStatus(silent = false) {
  if (!silent) loading.value = true;
  loadError.value = "";
  try {
    const res = await fetch("/api/thank-you/status", {
      headers: adminAuthHeaders(),
    });
    if (!res.ok) {
      throw new Error(`Failed to load campaign data (${res.status})`);
    }
    const data = await res.json();
    wahaReachable.value = Boolean(data.wahaReachable);
    wahaError.value = data.wahaError || "";
    sessions.value = data.sessions || [];
    guests.value = data.guests || [];
    logs.value = data.logs || [];
    defaultTemplate.value = data.defaultTemplate || "";

    if (!messageTemplate.value) {
      messageTemplate.value = data.config?.messageTemplate || data.defaultTemplate || "";
    }
    if (typeof data.config?.delaySeconds === "number") {
      delaySeconds.value = data.config.delaySeconds;
    }
    if (Array.isArray(data.config?.selectedSessions) && data.config.selectedSessions.length > 0) {
      activeSendingSessions.value = data.config.selectedSessions;
    } else if (activeSendingSessions.value.length === 0) {
      activeSendingSessions.value = connectedSessions.value.map((s) => s.name);
    }
    if (!testSession.value) {
      testSession.value = connectedSessions.value[0]?.name || sessions.value[0]?.name || "Bride";
    }
  } catch (err: any) {
    loadError.value = err?.message || "Could not load Thank You campaign.";
  } finally {
    loading.value = false;
  }
}

async function refreshSessionsOnly() {
  try {
    const res = await fetch("/api/waha/sessions", { headers: adminAuthHeaders() });
    if (res.ok) {
      const data = await res.json();
      wahaReachable.value = Boolean(data.reachable);
      wahaError.value = data.error || "";
      sessions.value = data.sessions || [];
      if (!testSession.value && connectedSessions.value.length > 0) {
        testSession.value = connectedSessions.value[0].name;
      }
    }
  } catch {
    // ignore
  }
}

function toggleSendingSession(name: string) {
  const idx = activeSendingSessions.value.indexOf(name);
  if (idx >= 0) {
    activeSendingSessions.value.splice(idx, 1);
  } else {
    activeSendingSessions.value.push(name);
  }
}

async function addNewDevice() {
  const raw = newDeviceName.value.trim();
  if (!raw) return;
  addingDevice.value = true;
  deviceError.value = "";
  deviceNotice.value = "";
  try {
    const res = await fetch("/api/waha/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...adminAuthHeaders() },
      body: JSON.stringify({ name: raw }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.message || "Could not add WhatsApp device.");
    }
    newDeviceName.value = "";
    await refreshSessionsOnly();
    const createdName = data.session?.name || raw;
    deviceNotice.value = `Device "${createdName}" is ready. Scan the QR code to link WhatsApp.`;
    openQrModal(createdName);
  } catch (err: any) {
    deviceError.value = err?.message || "Failed to add device.";
  } finally {
    addingDevice.value = false;
  }
}

async function runDeviceAction(name: string, action: "start" | "stop" | "restart" | "logout") {
  deviceActionBusy.value[name] = true;
  deviceError.value = "";
  deviceNotice.value = "";
  try {
    const res = await fetch(`/api/waha/sessions/${encodeURIComponent(name)}/action`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...adminAuthHeaders() },
      body: JSON.stringify({ action }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.message || `Could not ${action} device.`);
    }
    deviceNotice.value = `Device "${name}" ${action}ed.`;
    await refreshSessionsOnly();
  } catch (err: any) {
    deviceError.value = err?.message || `Failed to ${action} device.`;
  } finally {
    deviceActionBusy.value[name] = false;
  }
}

async function deleteDevice(name: string) {
  if (!window.confirm(`Remove WhatsApp device "${name}"?`)) return;
  deviceActionBusy.value[name] = true;
  deviceError.value = "";
  try {
    const res = await fetch(`/api/waha/sessions/${encodeURIComponent(name)}`, {
      method: "DELETE",
      headers: adminAuthHeaders(),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.message || "Could not delete device.");
    }
    activeSendingSessions.value = activeSendingSessions.value.filter((s) => s !== name);
    await refreshSessionsOnly();
  } catch (err: any) {
    deviceError.value = err?.message || "Failed to remove device.";
  } finally {
    deviceActionBusy.value[name] = false;
  }
}

async function pollQr(autoStart = false) {
  if (!qrSessionName.value) return;
  qrLoading.value = true;
  qrError.value = "";
  try {
    const res = await fetch(
      `/api/waha/sessions/${encodeURIComponent(qrSessionName.value)}/qr${autoStart ? "?autoStart=true" : ""}`,
      { headers: adminAuthHeaders() },
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.message || "Could not fetch QR code.");
    }
    qrStatus.value = data.status || "UNKNOWN";
    qrDataUrl.value = data.qrDataUrl || null;
    qrConnectedPhone.value = data.phone || null;

    if (data.isConnected) {
      stopQrPolling();
      if (!activeSendingSessions.value.includes(qrSessionName.value)) {
        activeSendingSessions.value.push(qrSessionName.value);
      }
      await refreshSessionsOnly();
    }
  } catch (err: any) {
    qrError.value = err?.message || "Could not load QR code.";
  } finally {
    qrLoading.value = false;
  }
}

function stopQrPolling() {
  if (qrPollTimer) {
    clearInterval(qrPollTimer);
    qrPollTimer = null;
  }
}

function openQrModal(name: string) {
  stopQrPolling();
  qrSessionName.value = name;
  qrStatus.value = "LOADING";
  qrDataUrl.value = null;
  qrConnectedPhone.value = null;
  qrError.value = "";
  qrModalOpen.value = true;
  pollQr(true);
  qrPollTimer = setInterval(() => pollQr(false), 3000);
}

function closeQrModal() {
  stopQrPolling();
  qrModalOpen.value = false;
  refreshSessionsOnly();
}

async function saveSettings() {
  savingSettings.value = true;
  settingsSavedMsg.value = "";
  try {
    const res = await fetch("/api/thank-you/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...adminAuthHeaders() },
      body: JSON.stringify({
        messageTemplate: messageTemplate.value,
        selectedSessions: activeSendingSessions.value,
        delaySeconds: delaySeconds.value,
      }),
    });
    if (res.ok) {
      settingsSavedMsg.value = "Message & settings saved!";
      setTimeout(() => {
        settingsSavedMsg.value = "";
      }, 3000);
    }
  } finally {
    savingSettings.value = false;
  }
}

function insertToken(token: string) {
  messageTemplate.value = `${messageTemplate.value}${messageTemplate.value.endsWith(" ") ? "" : " "}${token}`;
}

async function sendTest() {
  if (!testPhone.value.trim()) return;
  sendingTest.value = true;
  testResult.value = null;
  try {
    const res = await fetch("/api/thank-you/test", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...adminAuthHeaders() },
      body: JSON.stringify({
        phone: testPhone.value.trim(),
        session: testSession.value || connectedSessions.value[0]?.name || "Bride",
        customTemplate: messageTemplate.value,
      }),
    });
    const data = await res.json();
    testResult.value = data;
  } catch (err: any) {
    testResult.value = {
      success: false,
      failureReason: err?.message || "Test send failed.",
      possibleSolution: "Check that your selected WhatsApp device is connected.",
    };
  } finally {
    sendingTest.value = false;
  }
}

async function sendToGuest(guestId: string, overrideSession?: string): Promise<SendLogRow | null> {
  sendingGuestId.value = guestId;
  const session = overrideSession || pickNextSession();
  try {
    const res = await fetch("/api/thank-you/send", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...adminAuthHeaders() },
      body: JSON.stringify({
        guestId,
        session,
        customTemplate: messageTemplate.value,
      }),
    });
    const data = await res.json();
    if (data?.log) {
      logs.value.unshift(data.log);
      const guest = guests.value.find((g) => g.id === guestId);
      if (guest) {
        if (data.log.status === "sent") {
          guest.thankYouSent = true;
          guest.lastAttemptStatus = "sent";
          guest.lastFailureReason = null;
        } else {
          guest.lastAttemptStatus = "failed";
          guest.lastFailureReason = data.log.failureReason;
        }
        guest.lastAttemptAt = data.log.attemptedAt;
      }
      return data.log;
    }
    return null;
  } finally {
    sendingGuestId.value = null;
  }
}

async function retryLogRow(log: SendLogRow) {
  if (!log.guestId) return;
  retryingLogId.value = log.id;
  try {
    const chosenSession =
      retrySessionOverride.value[log.id] || connectedSessions.value[0]?.name || log.sessionName || "Bride";
    await sendToGuest(log.guestId, chosenSession);
  } finally {
    retryingLogId.value = null;
  }
}

function clearCampaignTimer() {
  if (campaignTimer) {
    clearInterval(campaignTimer);
    campaignTimer = null;
  }
}

async function processNextInQueue() {
  if (campaignState.value !== "running") return;
  if (queueIndex.value >= queueSnapshot.value.length) {
    campaignState.value = "finished";
    clearCampaignTimer();
    return;
  }
  const guest = queueSnapshot.value[queueIndex.value];
  await sendToGuest(guest.id);
  queueIndex.value += 1;

  if (queueIndex.value >= queueSnapshot.value.length) {
    campaignState.value = "finished";
    clearCampaignTimer();
    return;
  }

  // Randomized pacing (±35% jitter around the chosen delay) so sends don't look robotic to WhatsApp
  const base = Math.max(20, Number(delaySeconds.value) || 45);
  const minWait = Math.max(15, Math.round(base * 0.7));
  const maxWait = Math.round(base * 1.35);
  countdownSeconds.value = Math.floor(Math.random() * (maxWait - minWait + 1)) + minWait;
  clearCampaignTimer();
  campaignTimer = setInterval(() => {
    if (campaignState.value !== "running") return;
    if (countdownSeconds.value > 1) {
      countdownSeconds.value -= 1;
    } else {
      clearCampaignTimer();
      processNextInQueue();
    }
  }, 1000);
}

function startCampaign() {
  if (connectedSessions.value.length === 0) {
    deviceError.value = "Please connect at least one WhatsApp device above before starting the campaign.";
    return;
  }
  const list = [...filteredQueue.value];
  if (list.length === 0) return;
  queueSnapshot.value = list;
  queueIndex.value = 0;
  campaignState.value = "running";
  saveSettings();
  processNextInQueue();
}

function pauseCampaign() {
  campaignState.value = "paused";
  clearCampaignTimer();
}

function resumeCampaign() {
  if (queueIndex.value >= queueSnapshot.value.length) {
    campaignState.value = "finished";
    return;
  }
  campaignState.value = "running";
  processNextInQueue();
}

function stopCampaign() {
  campaignState.value = "idle";
  clearCampaignTimer();
  countdownSeconds.value = 0;
}

onMounted(() => {
  fetchStatus();
});

onUnmounted(() => {
  stopQrPolling();
  clearCampaignTimer();
});
</script>

<template>
  <div class="space-y-6 text-slate-800 max-w-7xl mx-auto">
    <!-- Header -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div>
        <p class="text-sm text-slate-500 mt-0.5">
          Connect your WhatsApp phone(s) right here, send thank-you messages, and track every single send attempt.
        </p>
      </div>
      <button
        type="button"
        @click="fetchStatus(false)"
        class="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 self-start sm:self-auto"
      >
        ↻ Refresh Status
      </button>
    </div>

    <div v-if="loading" class="p-8 text-center text-sm text-slate-500 bg-white rounded-xl border border-slate-200">
      Loading guests, WhatsApp devices, and delivery logs...
    </div>

    <div v-else-if="loadError" class="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
      {{ loadError }}
    </div>

    <template v-else>
      <!-- Summary Stats -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div class="bg-white rounded-xl border border-slate-200 p-4">
          <div class="text-xs font-medium text-slate-500">Attending Guests</div>
          <div class="text-2xl font-bold text-slate-900 mt-1">{{ guests.length }}</div>
        </div>
        <div class="bg-emerald-50/60 rounded-xl border border-emerald-200 p-4">
          <div class="text-xs font-medium text-emerald-700">Sent Successfully</div>
          <div class="text-2xl font-bold text-emerald-800 mt-1">{{ sentGuestCount }}</div>
        </div>
        <div
          class="bg-rose-50/70 rounded-xl border border-rose-200 p-4 cursor-pointer hover:bg-rose-50 transition"
          @click="logFilter = 'failed'"
        >
          <div class="text-xs font-medium text-rose-700">Failed Attempts (Click to view)</div>
          <div class="text-2xl font-bold text-rose-800 mt-1">{{ failedLogCount }}</div>
        </div>
        <div class="bg-amber-50/60 rounded-xl border border-amber-200 p-4">
          <div class="text-xs font-medium text-amber-800">Not Yet Sent</div>
          <div class="text-2xl font-bold text-amber-900 mt-1">{{ pendingGuestCount }}</div>
        </div>
      </div>

      <!-- 1. WhatsApp Devices / Multi-Session Hub -->
      <section class="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <button
            type="button"
            @click="section1Open = !section1Open"
            class="flex items-start gap-2.5 text-left group"
          >
            <span class="mt-0.5 text-slate-400 group-hover:text-slate-700 text-xs transition-transform" :class="section1Open ? 'rotate-90' : ''">
              ▶
            </span>
            <div>
              <div class="flex items-center gap-2 flex-wrap">
                <h2 class="text-base font-bold text-slate-900">1. WhatsApp Devices (Multi-Device Support)</h2>
                <span
                  class="px-2 py-0.5 text-[11px] font-semibold rounded-full border"
                  :class="connectedSessions.length > 0 ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-800 border-amber-200'"
                >
                  {{ connectedSessions.length }} connected
                </span>
              </div>
              <p class="text-xs text-slate-500 mt-0.5">
                Connect one or more phones by scanning a QR code. Check multiple connected devices to split sending across
                them.
              </p>
            </div>
          </button>

          <!-- Add New Device Form -->
          <form v-show="section1Open" @submit.prevent="addNewDevice" class="flex items-center gap-2">
            <input
              v-model="newDeviceName"
              type="text"
              placeholder="New device name (e.g. BridesPhone)"
              class="px-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 w-56"
            />
            <button
              type="submit"
              :disabled="addingDevice || !newDeviceName.trim()"
              class="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {{ addingDevice ? "Adding..." : "+ Add Device" }}
            </button>
          </form>
        </div>

        <div v-show="section1Open" class="space-y-4">

        <div v-if="!wahaReachable" class="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
          Could not reach the WhatsApp server: {{ wahaError }}
        </div>
        <div v-if="deviceError" class="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
          {{ deviceError }}
        </div>
        <div
          v-if="deviceNotice"
          class="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800"
        >
          {{ deviceNotice }}
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          <div
            v-for="s in sessions"
            :key="s.name"
            class="rounded-xl border p-3.5 flex flex-col justify-between gap-3 transition"
            :class="s.isConnected ? 'border-emerald-200 bg-emerald-50/30' : 'border-slate-200 bg-slate-50/50'"
          >
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <div class="flex items-center gap-2">
                  <input
                    v-if="s.isConnected"
                    type="checkbox"
                    :checked="activeSendingSessions.includes(s.name)"
                    @change="toggleSendingSession(s.name)"
                    class="rounded border-slate-300 text-purple-700 focus:ring-purple-500"
                    title="Use this device for sending"
                  />
                  <span class="font-semibold text-sm text-slate-900 truncate">{{ s.name }}</span>
                </div>
                <div class="text-xs text-slate-500 mt-1">
                  <template v-if="s.isConnected && s.phone">
                    Linked: <span class="font-medium text-slate-700">+{{ s.phone }}</span>
                    <span v-if="s.pushName && s.pushName !== s.name"> ({{ s.pushName }})</span>
                  </template>
                  <template v-else> Not linked to a phone yet </template>
                </div>
              </div>

              <span
                class="px-2 py-0.5 text-[11px] font-semibold rounded-full border shrink-0"
                :class="statusBadgeClass(s.status)"
              >
                {{ statusLabel(s.status) }}
              </span>
            </div>

            <div class="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-200/70">
              <button
                v-if="!s.isConnected"
                type="button"
                @click="openQrModal(s.name)"
                class="px-2.5 py-1 text-xs font-semibold rounded-md bg-purple-700 text-white hover:bg-purple-800"
              >
                Connect / Scan QR
              </button>
              <button
                type="button"
                :disabled="deviceActionBusy[s.name]"
                @click="runDeviceAction(s.name, 'restart')"
                class="px-2.5 py-1 text-xs font-medium rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 disabled:opacity-50"
              >
                Restart
              </button>
              <button
                v-if="s.isConnected"
                type="button"
                :disabled="deviceActionBusy[s.name]"
                @click="runDeviceAction(s.name, 'logout')"
                class="px-2.5 py-1 text-xs font-medium rounded-md border border-amber-300 bg-white hover:bg-amber-50 text-amber-800 disabled:opacity-50"
              >
                Unlink
              </button>
              <button
                v-if="s.name !== 'default'"
                type="button"
                :disabled="deviceActionBusy[s.name]"
                @click="deleteDevice(s.name)"
                class="px-2.5 py-1 text-xs font-medium rounded-md border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 disabled:opacity-50 ml-auto"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
        </div>
      </section>

      <!-- 2. Message Composer & Campaign Runner -->
      <section class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <!-- Left: Template + Test Send -->
        <div class="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div class="flex items-center justify-between gap-2">
            <button
              type="button"
              @click="section2Open = !section2Open"
              class="flex items-center gap-2 text-left group"
            >
              <span class="text-slate-400 group-hover:text-slate-700 text-xs transition-transform" :class="section2Open ? 'rotate-90' : ''">
                ▶
              </span>
              <h2 class="text-base font-bold text-slate-900">2. Thank You Message</h2>
            </button>
            <div v-show="section2Open" class="flex items-center gap-2">
              <button
                type="button"
                @click="messageTemplate = defaultTemplate"
                class="text-xs text-slate-500 hover:text-slate-800 underline"
              >
                Reset default
              </button>
              <button
                type="button"
                :disabled="savingSettings"
                @click="saveSettings"
                class="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {{ savingSettings ? "Saving..." : "Save Message" }}
              </button>
            </div>
          </div>

          <div v-show="section2Open" class="space-y-4">

          <div v-if="settingsSavedMsg" class="text-xs text-emerald-700 font-medium">{{ settingsSavedMsg }}</div>

          <div class="flex flex-wrap items-center gap-1.5 text-xs">
            <span class="text-slate-500">Insert variable:</span>
            <button
              type="button"
              @click="insertToken('[Greeting]')"
              class="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-mono text-[11px]"
              title="Randomly rotates between Hi, Dear, and Hello"
            >
              [Greeting]
            </button>
            <button
              type="button"
              @click="insertToken('[Guest Name]')"
              class="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-mono text-[11px]"
            >
              [Guest Name]
            </button>
            <span class="text-[11px] text-slate-400 ml-1">([Greeting] rotates Hi / Dear / Hello)</span>
          </div>

          <textarea
            v-model="messageTemplate"
            rows="8"
            class="w-full rounded-lg border border-slate-300 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
          ></textarea>

          <!-- Preview -->
          <div class="rounded-lg bg-slate-50 border border-slate-200 p-3">
            <div class="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">Message Preview</div>
            <div class="text-xs text-slate-700 whitespace-pre-wrap leading-relaxed">{{ previewText }}</div>
          </div>

          <!-- Test Send -->
          <div class="pt-3 border-t border-slate-200 space-y-2">
            <div class="text-xs font-semibold text-slate-700">Send a Test Message to Yourself First</div>
            <div class="flex flex-wrap items-center gap-2">
              <input
                v-model="testPhone"
                type="text"
                placeholder="Your WhatsApp number (e.g. 08012345678)"
                class="px-3 py-1.5 text-xs border border-slate-300 rounded-lg w-56"
              />
              <select v-model="testSession" class="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white">
                <option v-for="s in sessions" :key="s.name" :value="s.name">
                  {{ s.name }} ({{ s.isConnected ? "Connected" : s.status }})
                </option>
              </select>
              <button
                type="button"
                :disabled="sendingTest || !testPhone.trim()"
                @click="sendTest"
                class="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-purple-700 text-white hover:bg-purple-800 disabled:opacity-50"
              >
                {{ sendingTest ? "Sending..." : "Send Test" }}
              </button>
            </div>
            <div
              v-if="testResult"
              class="p-2.5 rounded-lg text-xs"
              :class="
                testResult.success
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-rose-50 text-rose-800 border border-rose-200'
              "
            >
              <template v-if="testResult.success">✓ Test message sent! Check your WhatsApp.</template>
              <template v-else>
                <div class="font-semibold">✕ {{ testResult.failureReason }}</div>
                <div class="mt-1 text-slate-700"><strong>Try this:</strong> {{ testResult.possibleSolution }}</div>
              </template>
            </div>
          </div>
          </div>
        </div>

        <!-- Right: Campaign Runner -->
        <div
          class="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between space-y-4"
        >
          <div class="flex items-center justify-between gap-2">
            <button
              type="button"
              @click="section3Open = !section3Open"
              class="flex items-center gap-2 text-left group"
            >
              <span class="text-slate-400 group-hover:text-slate-700 text-xs transition-transform" :class="section3Open ? 'rotate-90' : ''">
                ▶
              </span>
              <h2 class="text-base font-bold text-slate-900">3. Send Campaign</h2>
            </button>
            <span
              v-if="campaignState === 'running'"
              class="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-purple-100 text-purple-800"
            >
              Sending {{ queueIndex }}/{{ queueSnapshot.length }}
            </span>
          </div>

          <div v-show="section3Open" class="space-y-4">
          <div class="space-y-4">

            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Who to send to</label>
              <select
                v-model="audienceFilter"
                :disabled="campaignState === 'running'"
                class="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="pending">Not Yet Sent ({{ pendingGuestCount }} guests)</option>
                <option value="checked_in_pending">Checked-In Guests Not Yet Sent</option>
                <option value="failed">Previously Failed Only (Retry Queue)</option>
                <option value="all">All Attending Guests ({{ guests.length }} guests)</option>
              </select>
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">
                Wait time between messages (randomized ±35% to prevent WhatsApp bans)
              </label>
              <select
                v-model.number="delaySeconds"
                class="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option :value="30">~30 seconds (21–41s random)</option>
                <option :value="45">~45 seconds (32–61s random — Recommended)</option>
                <option :value="60">~60 seconds (42–81s random — Safe)</option>
                <option :value="90">~90 seconds (63–122s random — Extra Safe)</option>
                <option :value="120">~2 minutes (84–162s random — Ultra Safe)</option>
              </select>
            </div>

            <div class="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
              <div>
                <span class="font-semibold text-slate-700">Active Sending Devices:</span>
                <span v-if="effectiveSendingSessions.length > 0" class="text-emerald-700 font-medium">
                  {{ effectiveSendingSessions.join(", ") }}
                  <span v-if="effectiveSendingSessions.length > 1">(rotating automatically)</span>
                </span>
                <span v-else class="text-rose-700 font-medium">None connected — scan a QR code above first</span>
              </div>
              <div>
                <span class="font-semibold text-slate-700">Guests in this batch:</span>
                <span>{{ filteredQueue.length }}</span>
              </div>
            </div>

            <!-- Live Progress -->
            <div
              v-if="campaignState !== 'idle'"
              class="p-3.5 rounded-xl bg-purple-50 border border-purple-200 space-y-2"
            >
              <div class="flex items-center justify-between text-xs font-semibold text-purple-900">
                <span>
                  {{
                    campaignState === "running"
                      ? "Sending in progress..."
                      : campaignState === "paused"
                        ? "Campaign paused"
                        : "Batch complete!"
                  }}
                </span>
                <span>{{ queueIndex }} / {{ queueSnapshot.length }}</span>
              </div>
              <div class="w-full h-2 bg-purple-200 rounded-full overflow-hidden">
                <div
                  class="h-full bg-purple-700 transition-all"
                  :style="{ width: `${queueSnapshot.length ? (queueIndex / queueSnapshot.length) * 100 : 0}%` }"
                ></div>
              </div>
              <div v-if="campaignState === 'running' && countdownSeconds > 0" class="text-xs text-purple-800">
                Next message in <strong>{{ countdownSeconds }}s</strong>...
              </div>
            </div>
          </div>

          <!-- Action Buttons -->
          <div class="space-y-2 pt-2 border-t border-slate-200">
            <div class="flex flex-wrap gap-2">
              <button
                v-if="campaignState === 'idle' || campaignState === 'finished'"
                type="button"
                :disabled="filteredQueue.length === 0 || effectiveSendingSessions.length === 0"
                @click="startCampaign"
                class="flex-1 px-4 py-2.5 text-sm font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                Start Sending ({{ filteredQueue.length }})
              </button>
              <button
                v-if="campaignState === 'running'"
                type="button"
                @click="pauseCampaign"
                class="flex-1 px-4 py-2.5 text-sm font-semibold rounded-lg bg-amber-500 text-white hover:bg-amber-600"
              >
                Pause
              </button>
              <button
                v-if="campaignState === 'paused'"
                type="button"
                @click="resumeCampaign"
                class="flex-1 px-4 py-2.5 text-sm font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
              >
                Resume
              </button>
              <button
                v-if="campaignState === 'running' || campaignState === 'paused'"
                type="button"
                @click="stopCampaign"
                class="px-4 py-2.5 text-sm font-semibold rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700"
              >
                Stop
              </button>
            </div>

            <button
              type="button"
              @click="showQueueList = !showQueueList"
              class="w-full text-xs text-slate-600 hover:text-slate-900 py-1 underline"
            >
              {{
                showQueueList
                  ? "Hide individual guest queue"
                  : `Or view & send to individual guests (${filteredQueue.length})`
              }}
            </button>
          </div>
          </div>
        </div>
      </section>

      <!-- Optional Individual Guest Queue -->
      <section v-if="showQueueList" class="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
        <div class="flex items-center justify-between">
          <h3 class="text-sm font-bold text-slate-900">Selected Queue ({{ filteredQueue.length }} guests)</h3>
          <button type="button" @click="showQueueList = false" class="text-xs text-slate-500 hover:text-slate-800">
            Close
          </button>
        </div>
        <div class="max-h-72 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-lg">
          <div
            v-for="g in filteredQueue"
            :key="g.id"
            class="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs hover:bg-slate-50"
          >
            <div>
              <div class="font-semibold text-slate-900">
                {{ g.leadName }}
                <span v-if="g.hasSpouse && g.spouseName" class="text-slate-500 font-normal"
                  >&amp; {{ g.spouseName }}</span
                >
              </div>
              <div class="text-slate-500">
                {{ g.leadPhone || "No phone on file" }} • {{ g.groupName || "No group" }}
              </div>
            </div>
            <button
              type="button"
              :disabled="sendingGuestId === g.id"
              @click="sendToGuest(g.id)"
              class="px-3 py-1.5 text-xs font-semibold rounded-md bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {{ sendingGuestId === g.id ? "Sending..." : "Send Now" }}
            </button>
          </div>
        </div>
      </section>

      <!-- 4. Every Send Attempt (One Row Per Attempt) -->
      <section class="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 class="text-base font-bold text-slate-900">4. Delivery Log — Every Send Attempt</h2>
            <p class="text-xs text-slate-500 mt-0.5">
              Every attempt (successful or failed) is saved in its own row with why it failed and how to fix it.
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <div class="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-100 text-xs">
              <button
                type="button"
                @click="logFilter = 'all'"
                class="px-2.5 py-1 rounded-md font-medium"
                :class="logFilter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'"
              >
                All ({{ logs.length }})
              </button>
              <button
                type="button"
                @click="logFilter = 'failed'"
                class="px-2.5 py-1 rounded-md font-medium"
                :class="logFilter === 'failed' ? 'bg-rose-600 text-white shadow-xs' : 'text-rose-700'"
              >
                Failed ({{ failedLogCount }})
              </button>
              <button
                type="button"
                @click="logFilter = 'sent'"
                class="px-2.5 py-1 rounded-md font-medium"
                :class="logFilter === 'sent' ? 'bg-emerald-600 text-white shadow-xs' : 'text-emerald-700'"
              >
                Sent ({{ sentLogCount }})
              </button>
            </div>

            <input
              v-model="logSearch"
              type="text"
              placeholder="Search guest, phone, or reason..."
              class="px-3 py-1.5 text-xs border border-slate-300 rounded-lg w-56"
            />
          </div>
        </div>

        <div
          v-if="filteredLogs.length === 0"
          class="p-8 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl"
        >
          No send attempts recorded yet for this filter.
        </div>

        <div v-else class="overflow-x-auto border border-slate-200 rounded-xl">
          <table class="w-full text-left border-collapse text-xs">
            <thead class="bg-slate-50 text-slate-600 uppercase text-[11px] border-b border-slate-200">
              <tr>
                <th class="py-2.5 px-3">Status</th>
                <th class="py-2.5 px-3">Guest</th>
                <th class="py-2.5 px-3">Phone</th>
                <th class="py-2.5 px-3">Device</th>
                <th class="py-2.5 px-3">Time</th>
                <th class="py-2.5 px-3 min-w-[280px]">Details / Why It Failed &amp; Solution</th>
                <th class="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              <tr
                v-for="row in filteredLogs"
                :key="row.id"
                :class="row.status === 'failed' ? 'bg-rose-50/30' : 'hover:bg-slate-50/70'"
              >
                <td class="py-3 px-3 align-top whitespace-nowrap">
                  <span
                    class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border"
                    :class="
                      row.status === 'sent'
                        ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                        : 'bg-rose-100 text-rose-800 border-rose-200'
                    "
                  >
                    {{ row.status === "sent" ? "✓ Sent" : "✕ Failed" }}
                  </span>
                </td>

                <td class="py-3 px-3 align-top">
                  <div class="font-semibold text-slate-900">{{ row.guestName }}</div>
                  <div v-if="row.groupName" class="text-[11px] text-slate-500">{{ row.groupName }}</div>
                </td>

                <td class="py-3 px-3 align-top font-mono text-[11px] text-slate-700 whitespace-nowrap">
                  {{ row.phone || "—" }}
                </td>

                <td class="py-3 px-3 align-top whitespace-nowrap text-slate-700">
                  {{ row.sessionName || "—" }}
                </td>

                <td class="py-3 px-3 align-top whitespace-nowrap text-slate-500">
                  {{ formatTime(row.attemptedAt) }}
                </td>

                <td class="py-3 px-3 align-top space-y-1.5">
                  <template v-if="row.status === 'sent'">
                    <div class="text-emerald-800 font-medium">Delivered via {{ row.sessionName }}</div>
                  </template>
                  <template v-else>
                    <div class="text-rose-800 font-semibold">Why: {{ row.failureReason }}</div>
                    <div
                      v-if="row.possibleSolution"
                      class="p-2 rounded-md bg-amber-50 border border-amber-200 text-amber-950"
                    >
                      <strong>Possible solution:</strong> {{ row.possibleSolution }}
                    </div>
                    <button
                      v-if="row.rawError"
                      type="button"
                      @click="expandedRawErrors[row.id] = !expandedRawErrors[row.id]"
                      class="text-[11px] text-slate-500 hover:text-slate-800 underline"
                    >
                      {{ expandedRawErrors[row.id] ? "Hide technical error" : "Show technical error" }}
                    </button>
                    <pre
                      v-if="expandedRawErrors[row.id]"
                      class="p-2 rounded bg-slate-900 text-slate-100 text-[10px] whitespace-pre-wrap break-all"
                      >{{ row.rawError }}</pre
                    >
                  </template>

                  <div v-if="row.message">
                    <button
                      type="button"
                      @click="expandedMessages[row.id] = !expandedMessages[row.id]"
                      class="text-[11px] text-purple-700 hover:underline"
                    >
                      {{ expandedMessages[row.id] ? "Hide message" : "View message" }}
                    </button>
                    <div
                      v-if="expandedMessages[row.id]"
                      class="mt-1 p-2 rounded bg-slate-50 border border-slate-200 text-[11px] text-slate-700 whitespace-pre-wrap"
                    >
                      {{ row.message }}
                    </div>
                  </div>
                </td>

                <td class="py-3 px-3 align-top text-right whitespace-nowrap">
                  <div v-if="row.status === 'failed' && row.guestId" class="inline-flex items-center gap-1.5">
                    <select
                      v-if="connectedSessions.length > 1"
                      v-model="retrySessionOverride[row.id]"
                      class="px-1.5 py-1 text-[11px] border border-slate-300 rounded bg-white"
                    >
                      <option value="">Auto device</option>
                      <option v-for="cs in connectedSessions" :key="cs.name" :value="cs.name">
                        {{ cs.name }}
                      </option>
                    </select>
                    <button
                      type="button"
                      :disabled="retryingLogId === row.id"
                      @click="retryLogRow(row)"
                      class="px-2.5 py-1 text-xs font-semibold rounded-md bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50"
                    >
                      {{ retryingLogId === row.id ? "Retrying..." : "↻ Retry" }}
                    </button>
                  </div>
                  <span v-else class="text-slate-400">—</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>

    <!-- QR Code Connect Modal -->
    <div
      v-if="qrModalOpen"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
      @click.self="closeQrModal"
    >
      <div class="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
        <div class="flex items-center justify-between">
          <div>
            <h3 class="text-lg font-bold text-slate-900">Connect "{{ qrSessionName }}"</h3>
            <p class="text-xs text-slate-500">Link this WhatsApp phone to send messages</p>
          </div>
          <button type="button" @click="closeQrModal" class="text-slate-400 hover:text-slate-700 text-lg font-bold">
            ✕
          </button>
        </div>

        <div
          v-if="qrStatus === 'WORKING'"
          class="p-6 text-center bg-emerald-50 border border-emerald-200 rounded-xl space-y-2"
        >
          <div class="text-3xl">✅</div>
          <div class="text-base font-bold text-emerald-900">WhatsApp Connected!</div>
          <div v-if="qrConnectedPhone" class="text-xs text-emerald-800">Linked phone: +{{ qrConnectedPhone }}</div>
          <button
            type="button"
            @click="closeQrModal"
            class="mt-2 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
          >
            Done
          </button>
        </div>

        <div v-else class="space-y-4">
          <div
            class="flex items-center justify-center min-h-[240px] bg-slate-50 border border-slate-200 rounded-xl p-4"
          >
            <img v-if="qrDataUrl" :src="qrDataUrl" alt="WhatsApp QR Code" class="w-56 h-56 object-contain" />
            <div v-else-if="qrError" class="text-xs text-rose-700 text-center space-y-2">
              <div>{{ qrError }}</div>
              <button type="button" @click="pollQr(true)" class="underline font-semibold">Try again</button>
            </div>
            <div v-else class="text-xs text-slate-500 text-center">
              Starting WhatsApp session and generating QR code...
            </div>
          </div>

          <ol class="text-xs text-slate-600 space-y-1.5 list-decimal list-inside bg-slate-50 p-3 rounded-lg">
            <li>Open <strong>WhatsApp</strong> on your phone</li>
            <li>Go to <strong>Settings</strong> (or menu ⋮) → <strong>Linked Devices</strong></li>
            <li>Tap <strong>Link a Device</strong> and scan this QR code</li>
          </ol>

          <div class="flex items-center justify-between text-[11px] text-slate-500">
            <span>Status: {{ qrStatus }} (auto-refreshing)</span>
            <button type="button" @click="pollQr(false)" class="text-purple-700 font-semibold hover:underline">
              Refresh QR
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
