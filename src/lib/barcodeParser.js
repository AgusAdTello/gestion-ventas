/**
 * Interpreta códigos estándar (EAN-13/8, UPC, Code128, SKU) y etiquetas variables
 * EAN-13 de balanzas comerciales argentinas:
 * - Prefijos 20–24, 28–29: peso en gramos (dígitos 7..11 -> kg).
 * - Prefijos 25–27: precio total en centavos (dígitos 7..11 -> importe).
 */
export function parseBarcodeInput(rawCode) {
  const cleaned = String(rawCode || "").trim();
  const digitsOnly = cleaned.replace(/[^\d]/g, "");

  if (digitsOnly.length === 13 && cleaned === digitsOnly) {
    const prefix = Number(digitsOnly.slice(0, 2));
    const plu = digitsOnly.slice(2, 7);
    const valueRaw = Number(digitsOnly.slice(7, 12));

    if ((prefix >= 20 && prefix <= 24) || prefix === 28 || prefix === 29) {
      if (valueRaw > 0) {
        return {
          kind: "scale_weight",
          raw: cleaned,
          plu,
          weightKg: Math.round((valueRaw / 1000) * 1000) / 1000,
        };
      }
    }

    if (prefix >= 25 && prefix <= 27) {
      if (valueRaw > 0) {
        return {
          kind: "scale_price",
          raw: cleaned,
          plu,
          totalAmount: Math.round((valueRaw / 100) * 100) / 100,
        };
      }
    }
  }

  return { kind: "standard", raw: cleaned, code: cleaned };
}

export function normalizePlu(value) {
  const trimmed = String(value || "").trim().toLowerCase();
  const stripped = trimmed.replace(/^0+/, "");
  return stripped || "0";
}

let sharedAudioCtx = null;

function getAudioContext() {
  if (typeof window === "undefined") return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) sharedAudioCtx = new Ctx();
  if (sharedAudioCtx.state === "suspended") {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function playScanFeedback(success) {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (success) {
      osc.type = "sine";
      osc.frequency.setValueAtTime(1040, now);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.start(now);
      osc.stop(now + 0.095);
    } else {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.setValueAtTime(180, now + 0.08);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.start(now);
      osc.stop(now + 0.19);
    }
  } catch {
    // Ignore autoplay restrictions
  }
}
