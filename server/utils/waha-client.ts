export interface WahaSessionInfo {
  name: string;
  status: string;
  phone: string | null;
  pushName: string;
  isConnected: boolean;
}

export function getWahaConfig() {
  const config = useRuntimeConfig();
  const baseUrl = String(config.wahaUrl || "").replace(/\/+$/, "");
  const apiKey = String(config.wahaApiKey || "");
  if (!baseUrl) {
    throw new Error("WAHA server URL (WAHA_URL) is not configured.");
  }
  return { baseUrl, apiKey };
}

export function wahaHeaders(apiKey: string, extra: Record<string, string> = {}): Record<string, string> {
  return {
    Accept: "application/json",
    ...(apiKey ? { "X-Api-Key": apiKey } : {}),
    ...extra,
  };
}

export function sanitizeSessionName(raw: string): string {
  const cleaned = (raw || "")
    .trim()
    .replace(/\s+/g, "_")
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 40);
  return cleaned;
}

export function mapWahaSession(s: any): WahaSessionInfo {
  const status = String(s?.status || "UNKNOWN");
  return {
    name: String(s?.name || ""),
    status,
    phone: s?.me?.id ? String(s.me.id).replace(/@.*$/, "") : null,
    pushName: String(s?.me?.pushName || s?.name || ""),
    isConnected: status === "WORKING",
  };
}

export async function fetchWahaSessions(): Promise<WahaSessionInfo[]> {
  const { baseUrl, apiKey } = getWahaConfig();
  const res = await fetch(`${baseUrl}/api/sessions?all=true`, {
    headers: wahaHeaders(apiKey),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Failed to fetch WAHA sessions (${res.status}): ${text}`);
  }
  const data = await res.json();
  if (!Array.isArray(data)) return [];
  return data
    .filter((s: any) => s && typeof s === "object" && s.name)
    .map(mapWahaSession);
}
