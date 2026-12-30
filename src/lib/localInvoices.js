import { invoke } from "@tauri-apps/api/core";
import { isTauriRuntime } from "./external";

const PREVIEW_FILES_KEY = "adrev_pos_preview_invoices_v1";

function bytesToBase64(bytes) {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function inferMimeFromPath(filePath) {
  const lower = String(filePath || "").toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  return "image/jpeg";
}

function makeUniqueFilename(originalName) {
  const raw = String(originalName || "factura.jpg").trim();
  const safe = raw.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80);
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  return `${stamp}_${safe}`;
}

function readPreviewStore() {
  try {
    const raw = localStorage.getItem(PREVIEW_FILES_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export async function fileToBase64(file) {
  const buffer = await file.arrayBuffer();
  return bytesToBase64(new Uint8Array(buffer));
}

export async function saveInvoiceLocally(file) {
  const monthFolder = new Date().toISOString().slice(0, 7);
  const filename = makeUniqueFilename(file.name);
  const mimeType = file.type || inferMimeFromPath(filename);
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const base64Data = bytesToBase64(bytes);

  if (!isTauriRuntime()) {
    const relPath = `${monthFolder}/${filename}`;
    try {
      const store = readPreviewStore();
      // Keep small preview data URLs in localStorage only for demo mode
      if (bytes.length <= 2 * 1024 * 1024) {
        store[relPath] = `data:${mimeType};base64,${base64Data}`;
        localStorage.setItem(PREVIEW_FILES_KEY, JSON.stringify(store));
      }
    } catch {
      // Ignore quota exceeded in browser preview
    }
    return {
      relativePath: relPath,
      mimeType,
      base64Data,
      previewDataUrl: `data:${mimeType};base64,${base64Data}`,
    };
  }

  const relativePath = await invoke("save_invoice_file", {
    filename,
    bytes: Array.from(bytes),
    monthFolder,
  });

  return {
    relativePath,
    mimeType,
    base64Data,
    previewDataUrl: `data:${mimeType};base64,${base64Data}`,
  };
}

export async function openInvoicesFolder() {
  if (!isTauriRuntime()) {
    return {
      ok: false,
      message: "En la app de escritorio (.exe) se abre la carpeta Facturas en tu equipo.",
    };
  }
  await invoke("open_invoices_folder");
  return { ok: true };
}

export async function readInvoiceDataUrl(relativePath) {
  if (!relativePath) return null;
  const mimeType = inferMimeFromPath(relativePath);

  if (!isTauriRuntime()) {
    const store = readPreviewStore();
    return store[relativePath] || null;
  }

  const byteArray = await invoke("read_invoice_bytes", { relativePath });
  const bytes = new Uint8Array(byteArray);
  const b64 = bytesToBase64(bytes);
  return `data:${mimeType};base64,${b64}`;
}
