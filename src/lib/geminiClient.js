const GEMINI_MODEL = "gemini-2.5-flash";

function geminiEndpoint() {
  return `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;
}

function stripJsonFence(raw) {
  return String(raw || "")
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

function normalizeText(value) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function fuzzyMatchEntity(query, list, nameKey = "nombre") {
  if (!query) return null;
  const qNorm = normalizeText(query);
  if (qNorm.length < 2) return null;
  const qTokens = new Set(qNorm.split(" ").filter((t) => t.length >= 3));

  let best = null;
  let bestScore = 0;

  for (const item of list) {
    const cNorm = normalizeText(item[nameKey]);
    if (cNorm === qNorm) return item;
    if (cNorm.includes(qNorm) || qNorm.includes(cNorm)) {
      if (0.85 > bestScore) {
        bestScore = 0.85;
        best = item;
      }
      continue;
    }
    if (qTokens.size === 0) continue;
    const cTokens = cNorm.split(" ").filter((t) => t.length >= 3);
    let overlap = 0;
    for (const t of cTokens) {
      if (qTokens.has(t)) overlap += 1;
    }
    const score = overlap / Math.max(1, Math.min(qTokens.size, cTokens.length));
    if (score >= 0.5 && score > bestScore) {
      bestScore = score;
      best = item;
    }
  }
  return best;
}

export async function testGeminiConnection(apiKey) {
  const key = String(apiKey || "").trim();
  if (!key) throw new Error("Ingresá tu API Key de Gemini.");

  const res = await fetch(geminiEndpoint(), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": key,
    },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: "Respondé únicamente: OK" }] }],
      generationConfig: { maxOutputTokens: 16, temperature: 0 },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(
      res.status === 400 || res.status === 403
        ? "API Key inválida o sin permisos para Gemini."
        : `No se pudo conectar con Gemini (${res.status}). ${errText.slice(0, 120)}`
    );
  }
  return true;
}

export async function extractInvoiceWithGemini({
  apiKey,
  base64Data,
  mimeType,
  supplierHints = [],
  productHints = [],
}) {
  const key = String(apiKey || "").trim();
  if (!key) {
    throw new Error("Configurá tu API Key de Gemini en Configuración para leer facturas con IA.");
  }

  const prompt = [
    "Sos un asistente contable experto en facturas y remitos comerciales de Argentina.",
    "Analizá el comprobante adjunto y devolvé EXCLUSIVAMENTE un JSON válido con esta estructura:",
    '{"supplierName": string|null, "invoiceNumber": string|null, "invoiceDate": "AAAA-MM-DD"|null, "total": number|null, "notes": string|null, "items": [{"description": string, "qty": number, "unitCost": number}]}',
    "Reglas: números sin separadores de miles y con punto decimal. Si un dato no se ve, null.",
    supplierHints.length ? `Proveedores conocidos: ${supplierHints.slice(0, 40).join(", ")}` : "",
    productHints.length ? `Productos en catálogo (referencia): ${productHints.slice(0, 60).join(", ")}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const res = await fetch(geminiEndpoint(), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": key,
    },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [
            { text: prompt },
            { inline_data: { mime_type: mimeType, data: base64Data } },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: "application/json",
      },
    }),
  });

  if (!res.ok) {
    throw new Error(`No se pudo analizar la factura con Gemini (${res.status}).`);
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
  const parsed = JSON.parse(stripJsonFence(text));

  return {
    supplierName: parsed.supplierName || null,
    invoiceNumber: parsed.invoiceNumber || null,
    invoiceDate: parsed.invoiceDate || null,
    total: typeof parsed.total === "number" ? parsed.total : null,
    notes: parsed.notes || null,
    items: Array.isArray(parsed.items)
      ? parsed.items.map((it) => ({
          description: String(it.description || "Producto"),
          qty: Number(it.qty || 1),
          unitCost: Number(it.unitCost || 0),
        }))
      : [],
  };
}

export async function askGeminiBusinessAssistant({
  apiKey,
  question,
  history = [],
  contextSummary,
}) {
  const key = String(apiKey || "").trim();
  if (!key) {
    throw new Error("Sin API Key de Gemini configurada.");
  }

  const systemText = [
    "Sos el asistente comercial integrado en adrev.pos (sistema de gestión y punto de venta).",
    "Respondé en español rioplatense, de forma clara, concreta y útil para el dueño de un comercio.",
    "Usá exclusivamente los datos reales del comercio que se incluyen abajo. No inventes números.",
    "Máximo 180 palabras, con viñetas cortas si ayudan.",
    "",
    "DATOS REALES DEL COMERCIO:",
    contextSummary,
  ].join("\n");

  const contents = [
    ...history.slice(-6).map((h) => ({
      role: h.role === "assistant" ? "model" : "user",
      parts: [{ text: h.text }],
    })),
    { role: "user", parts: [{ text: question }] },
  ];

  const res = await fetch(geminiEndpoint(), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": key,
    },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: systemText }] },
      contents,
      generationConfig: { temperature: 0.35, maxOutputTokens: 512 },
    }),
  });

  if (!res.ok) {
    throw new Error(`Error al consultar Gemini (${res.status}).`);
  }

  const data = await res.json();
  const answer = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
  if (!answer.trim()) throw new Error("Gemini devolvió una respuesta vacía.");
  return answer.trim();
}
