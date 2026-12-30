export function isTauriRuntime() {
  return (
    typeof window !== "undefined" &&
    Boolean(window.__TAURI_INTERNALS__ || window.__TAURI__)
  );
}

/**
 * Normaliza un número de teléfono argentino para wa.me (solo dígitos con código país).
 */
export function normalizeWhatsAppPhone(rawPhone) {
  const digits = String(rawPhone || "").replace(/[^\d]/g, "");
  if (!digits) return "";
  if (digits.startsWith("54")) return digits;
  if (digits.startsWith("0")) return `549${digits.slice(1)}`;
  if (digits.length === 10) return `549${digits}`;
  return digits;
}

export function buildWhatsAppUrl(phone, text) {
  const cleanPhone = normalizeWhatsAppPhone(phone);
  const encoded = encodeURIComponent(String(text || ""));
  return cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

export async function openExternalUrl(url) {
  if (!url) return;
  if (isTauriRuntime()) {
    try {
      const { openUrl } = await import("@tauri-apps/plugin-opener");
      await openUrl(url);
      return;
    } catch (err) {
      console.warn("No se pudo abrir vía tauri-plugin-opener, fallback a window.open:", err);
    }
  }
  window.open(url, "_blank", "noopener,noreferrer");
}
