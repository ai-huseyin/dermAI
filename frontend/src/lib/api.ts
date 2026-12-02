import { AnalyzeResponse, HealthResponse } from "@/types/analysis";

const API_STORAGE_KEY = "dermai_custom_api_url";

export function getDefaultApiUrl(): string {
  const raw = process.env.NEXT_PUBLIC_API_URL || "http://localhost:7860";
  return raw.replace(/\/+$/, "");
}

export function getApiUrl(): string {
  if (typeof window !== "undefined") {
    try {
      const saved = window.localStorage.getItem(API_STORAGE_KEY);
      if (saved && saved.trim()) {
        return saved.trim().replace(/\/+$/, "");
      }
    } catch {
      // ignore storage errors
    }
  }
  return getDefaultApiUrl();
}

export function setCustomApiUrl(url: string): string {
  const cleaned = url.trim().replace(/\/+$/, "");
  if (typeof window !== "undefined") {
    try {
      if (!cleaned) {
        window.localStorage.removeItem(API_STORAGE_KEY);
      } else {
        window.localStorage.setItem(API_STORAGE_KEY, cleaned);
      }
    } catch {
      // ignore storage errors
    }
  }
  return getApiUrl();
}

export async function checkBackendHealth(overrideUrl?: string): Promise<HealthResponse | null> {
  const baseUrl = (overrideUrl ? overrideUrl.trim().replace(/\/+$/, "") : getApiUrl());
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5500);
    const res = await fetch(`${baseUrl}/health`, {
      method: "GET",
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!res.ok) return null;
    return (await res.json()) as HealthResponse;
  } catch {
    return null;
  }
}

export async function analyzeFaceImage(file: File): Promise<AnalyzeResponse> {
  const formData = new FormData();
  formData.append("file", file);

  const endpoint = `${getApiUrl()}/analyze`;
  let res: Response;

  try {
    res = await fetch(endpoint, {
      method: "POST",
      body: formData,
    });
  } catch {
    throw new Error(
      `dermAI analiz sunucusuna (${endpoint}) ulaşılamadı. Telefon veya tabletten bağlanıyorsanız sağ üstteki Sunucu Ayarı butonundan bilgisayarınızın Wi-Fi IP adresini (örn. http://192.168.x.x:7860) veya Hugging Face Spaces adresinizi girin.`
    );
  }

  if (!res.ok) {
    let detail = "Analiz sırasında bir sunucu hatası oluştu.";
    try {
      const errJson = await res.json();
      if (errJson?.detail) detail = String(errJson.detail);
    } catch {
      // ignore JSON parse failure
    }
    throw new Error(detail);
  }

  return (await res.json()) as AnalyzeResponse;
}
