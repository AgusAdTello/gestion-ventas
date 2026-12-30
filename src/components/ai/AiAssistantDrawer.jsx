import React, { useState, useRef, useEffect } from "react";
import { Loader2, Send, Sparkles, Trash2, X } from "lucide-react";
import { Button } from "../ui/Primitives";
import {
  getSettings,
  listProducts,
  listSalesForAnalytics,
  listSuppliers,
} from "../../lib/posDb";
import { askGeminiBusinessAssistant } from "../../lib/geminiClient";
import { formatMoney } from "../../lib/format";

const QUICK_PROMPTS = [
  "¿Qué debo reponer esta semana?",
  "¿Qué rubro rindió mejor?",
  "Resumen de ventas del mes",
  "Productos sin movimiento",
];

function renderFormattedText(text) {
  return String(text || "")
    .split("\n")
    .map((line, i) => {
      if (!line.trim()) return <div key={i} className="h-1.5" />;
      const parts = line.split(/(\*\*[^*]+\*\*|_[^_]+_)/g);
      return (
        <p key={i} className="leading-relaxed">
          {parts.map((part, idx) => {
            if (part.startsWith("**") && part.endsWith("**")) {
              return (
                <strong key={idx} className="font-semibold text-foreground">
                  {part.slice(2, -2)}
                </strong>
              );
            }
            if (part.startsWith("_") && part.endsWith("_") && part.length > 2) {
              return (
                <em key={idx} className="text-muted-foreground">
                  {part.slice(1, -1)}
                </em>
              );
            }
            return <span key={idx}>{part}</span>;
          })}
        </p>
      );
    });
}

export function AiAssistantDrawer({ open, onClose, storeName }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [modeLabel, setModeLabel] = useState("Resumen local + Gemini IA");
  const bottomRef = useRef(null);

  useEffect(() => {
    if (open) bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading, open]);

  if (!open) return null;

  async function buildContext() {
    const [settings, products, sales, suppliers] = await Promise.all([
      getSettings(),
      listProducts(),
      listSalesForAnalytics(),
      listSuppliers(),
    ]);
    const currency = settings.moneda || "ARS";
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 29);
    cutoff.setHours(0, 0, 0, 0);

    const recentSales = sales.filter((s) => new Date(s.fecha) >= cutoff);
    const totalRev = recentSales.reduce((acc, s) => acc + Number(s.total || 0), 0);
    const totalCost = recentSales.reduce((acc, s) => acc + Number(s.costo_total || 0), 0);

    const bySector = new Map();
    const byProd = new Map();
    const soldIds = new Set();

    for (const s of recentSales) {
      soldIds.add(Number(s.producto_id));
      const cat = s.categoria_nombre || "Sin rubro";
      bySector.set(cat, (bySector.get(cat) || 0) + Number(s.total || 0));
      const prev = byProd.get(Number(s.producto_id)) || {
        name: s.producto_nombre || "Producto",
        qty: 0,
        rev: 0,
      };
      prev.qty += Number(s.cantidad || 0);
      prev.rev += Number(s.total || 0);
      byProd.set(Number(s.producto_id), prev);
    }

    const topSectors = Array.from(bySector.entries()).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const topProducts = Array.from(byProd.values()).sort((a, b) => b.qty - a.qty).slice(0, 8);
    const lowStock = products.filter((p) => Number(p.stock) <= Number(p.stock_minimo ?? 4));
    const stagnant = products.filter((p) => Number(p.stock) > 0 && !soldIds.has(Number(p.id)));
    const supMap = new Map(suppliers.map((s) => [Number(s.id), s.nombre]));

    const fmt = (n) => formatMoney(n, currency);
    const localSummary = [
      `Resumen local de **${storeName}** (últimos 30 días):`,
      `• Facturación: **${fmt(totalRev)}** · Ganancia estimada: **${fmt(totalRev - totalCost)}** (${recentSales.length} renglones vendidos).`,
      topSectors.length > 0
        ? `• Rubro líder: **${topSectors[0][0]}** (${fmt(topSectors[0][1])}).`
        : "• Rubros: todavía sin ventas en los últimos 30 días.",
      lowStock.length > 0
        ? `• Reposición urgente (${lowStock.length}): ${lowStock
            .slice(0, 5)
            .map((p) => `${p.nombre} (${p.stock}/${p.stock_minimo})`)
            .join(", ")}.`
        : "• Stock: sin artículos por debajo del mínimo.",
      stagnant.length > 0
        ? `• Sin movimiento (${stagnant.length}): ${stagnant.slice(0, 4).map((p) => p.nombre).join(", ")}.`
        : "",
    ]
      .filter(Boolean)
      .join("\n");

    const contextSummary = [
      `Comercio: ${storeName} | Moneda: ${currency}`,
      `Últimos 30 días: facturación ${fmt(totalRev)}, costo ${fmt(totalCost)}, ganancia ${fmt(totalRev - totalCost)}.`,
      `Rubros top: ${topSectors.map(([k, v]) => `${k}: ${fmt(v)}`).join(" | ") || "sin datos"}`,
      `Más vendidos: ${topProducts.map((p) => `${p.name} (${p.qty} u., ${fmt(p.rev)})`).join(" | ") || "sin datos"}`,
      `Faltantes (${lowStock.length}): ${
        lowStock
          .slice(0, 12)
          .map((p) => `${p.nombre} [${p.stock}/${p.stock_minimo}, prov: ${supMap.get(Number(p.proveedor_id)) || "s/d"}]`)
          .join("; ") || "ninguno"
      }`,
      `Sin movimiento (${stagnant.length}): ${stagnant.slice(0, 8).map((p) => p.nombre).join(", ") || "ninguno"}`,
    ].join("\n");

    return { apiKey: settings.gemini_api_key || "", localSummary, contextSummary };
  }

  async function askQuestion(questionText) {
    const q = questionText.trim();
    if (!q || loading) return;
    setInput("");
    const historySnap = messages.slice(-6);
    setMessages((prev) => [...prev, { role: "user", text: q }]);
    setLoading(true);

    try {
      const ctx = await buildContext();
      if (!ctx.apiKey.trim()) {
        setModeLabel("Modo Offline (resumen local SQLite)");
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            text: `${ctx.localSummary}\n\n_Tip: Cargá tu API Key de Gemini en Configuración → Gemini IA para hacer preguntas abiertas cuando tengas internet._`,
          },
        ]);
        return;
      }

      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        setModeLabel("Sin internet (resumen local SQLite)");
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            text: `${ctx.localSummary}\n\n_Estás sin conexión a internet; te muestro el resumen instantáneo de tu base local._`,
          },
        ]);
        return;
      }

      const answer = await askGeminiBusinessAssistant({
        apiKey: ctx.apiKey,
        question: q,
        history: historySnap,
        contextSummary: ctx.contextSummary,
      });
      setModeLabel("Gemini 2.5 Flash activo");
      setMessages((prev) => [...prev, { role: "assistant", text: answer }]);
    } catch {
      const ctx = await buildContext();
      setModeLabel("Modo respaldo local");
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: `${ctx.localSummary}\n\n_No pudimos contactar a Gemini en este momento, así que te muestro tus números locales actualizados._`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/55 backdrop-blur-xs"
        onClick={onClose}
      />
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col glass-surface rounded-l-3xl p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
          <div className="space-y-0.5">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-brand-accent">
              <Sparkles className="h-3.5 w-3.5" />
              Asistente Comercial
            </p>
            <h2 className="text-lg font-bold tracking-tight text-foreground">{storeName}</h2>
            <p className="text-[11px] text-muted-foreground">{modeLabel}</p>
          </div>
          <div className="flex items-center gap-1">
            {messages.length > 0 ? (
              <button
                type="button"
                onClick={() => setMessages([])}
                title="Limpiar chat"
                className="rounded-full p-2 text-muted-foreground hover:bg-surface-elevated cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            ) : null}
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar asistente IA"
              className="rounded-full p-2 text-muted-foreground hover:bg-surface-elevated cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto py-4 pr-1">
          {messages.length === 0 ? (
            <div className="space-y-4">
              <div className="rounded-2xl border border-border bg-background/60 p-4 text-xs leading-relaxed text-muted-foreground">
                Consultá tus ventas, rubros ganadores o faltantes de stock. Funciona siempre offline con resumen instantáneo local, y con <strong>Gemini IA</strong> cuando cargues tu API Key y tengas internet.
              </div>
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Consultas rápidas
                </p>
                <div className="flex flex-wrap gap-2">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      disabled={loading}
                      onClick={() => askQuestion(prompt)}
                      className="rounded-full border border-border bg-background/70 px-3 py-1.5 text-left text-xs font-medium text-foreground transition-colors hover:border-brand-accent/60 hover:bg-surface-elevated/70 cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <>
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={
                    m.role === "user"
                      ? "ml-8 rounded-2xl rounded-tr-sm bg-brand-primary px-3.5 py-2.5 text-xs text-brand-primary-foreground"
                      : "mr-4 space-y-1 rounded-2xl rounded-tl-sm border border-border bg-background/80 px-3.5 py-2.5 text-xs text-foreground"
                  }
                >
                  {m.role === "user" ? m.text : renderFormattedText(m.text)}
                </div>
              ))}
              {loading ? (
                <div className="mr-8 inline-flex items-center gap-2 rounded-2xl border border-border bg-background/80 px-3.5 py-2.5 text-xs text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-accent" />
                  Analizando datos del comercio...
                </div>
              ) : null}
            </>
          )}
          <div ref={bottomRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            askQuestion(input);
          }}
          className="flex items-center gap-2 border-t border-border pt-3"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Escribí tu consulta comercial..."
            disabled={loading}
            className="h-10 flex-1 rounded-full border border-border bg-background px-4 text-xs text-foreground placeholder:text-muted-foreground/70 focus:border-brand-accent focus:outline-none"
          />
          <Button
            type="submit"
            size="sm"
            disabled={loading || input.trim().length < 2}
            className="h-10 w-10 shrink-0 rounded-full p-0"
            aria-label="Enviar consulta"
          >
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </aside>
    </div>
  );
}
