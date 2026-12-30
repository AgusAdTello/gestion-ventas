import React, { useState } from "react";
import { CheckCircle2, FileDown, MessageCircle, Printer, Receipt } from "lucide-react";
import { Modal, Button } from "../ui/Primitives";
import { AdrevLogo } from "../brand/AdrevLogo";
import { cn, formatDateTime, formatMoney } from "../../lib/format";
import {
  PAYMENT_METHOD_LABELS,
  generateReceiptPdf,
} from "../../lib/exportImport";
import { buildWhatsAppUrl, openExternalUrl } from "../../lib/external";

export function ThermalReceiptModal({
  open,
  onClose,
  receipt,
  storeInfo,
  justPaid = false,
  changeAmount = 0,
}) {
  const [paperWidth, setPaperWidth] = useState("80");
  const [pdfError, setPdfError] = useState("");

  if (!receipt) return null;

  const currency = storeInfo?.moneda || "ARS";
  const companyName = storeInfo?.nombre_comercio || "ADREV-POS";
  const formattedNumber = String(receipt.numero || receipt.id || 0).padStart(6, "0");

  function handlePdf() {
    setPdfError("");
    try {
      generateReceiptPdf({
        receipt,
        companyName,
        companyAddress: storeInfo?.direccion || "",
        companyTaxId: storeInfo?.cuit || "",
        ticketFooter: storeInfo?.pie_ticket || "¡Gracias por su compra!",
        logoBase64: storeInfo?.logo_base64 || "",
        currency,
      });
    } catch (err) {
      console.error("Error generando PDF:", err);
      setPdfError("No se pudo generar el archivo PDF.");
    }
  }

  function handleWhatsApp() {
    const lines = [
      `*${companyName}*`,
      `Comprobante X #${formattedNumber}`,
      `Fecha: ${formatDateTime(receipt.fecha)}`,
      `Atendió: ${receipt.cajero || "—"}`,
      receipt.cliente_nombre ? `Cliente: ${receipt.cliente_nombre}` : null,
      "------------------------",
      ...(receipt.items || []).map(
        (it) => `${it.cantidad}x ${it.nombre} — ${formatMoney(it.total, currency)}`
      ),
      "------------------------",
      Number(receipt.descuento || 0) > 0
        ? `Descuento: -${formatMoney(receipt.descuento, currency)}`
        : null,
      `*TOTAL: ${formatMoney(receipt.total, currency)}*`,
      `Pagos: ${(receipt.pagos || [])
        .map((p) => `${PAYMENT_METHOD_LABELS[p.metodo] || p.metodo} ${formatMoney(p.monto, currency)}`)
        .join(" + ")}`,
      storeInfo?.pie_ticket || "¡Gracias por su compra!",
      "_Documento no válido como factura fiscal_",
    ]
      .filter(Boolean)
      .join("\n");

    openExternalUrl(buildWhatsAppUrl(receipt.cliente_telefono || "", lines));
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Comprobante #${formattedNumber}`}
      subtitle="Impresión térmica 58mm / 80mm, PDF A4 o envío por WhatsApp."
      className="max-w-lg"
    >
      <div className="space-y-4">
        {justPaid ? (
          <div
            role="status"
            className="no-print flex items-start gap-3 rounded-2xl border border-emerald-500/40 bg-emerald-500/12 p-4"
          >
            <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-500" />
            <div className="space-y-1">
              <p className="text-base font-bold text-emerald-600 dark:text-emerald-300">
                Pago realizado con éxito
              </p>
              <p className="text-sm text-foreground tabular-nums">
                Comprobante <span className="font-mono font-semibold">#{formattedNumber}</span> ·{" "}
                <strong className="font-mono">{formatMoney(receipt.total, currency)}</strong>
              </p>
              {changeAmount > 0 ? (
                <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-300 tabular-nums">
                  Vuelto a entregar: {formatMoney(changeAmount, currency)}
                </p>
              ) : null}
            </div>
          </div>
        ) : null}

        {pdfError ? (
          <div className="no-print rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs font-medium text-red-400">
            {pdfError}
          </div>
        ) : null}

        <div className="no-print flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-full border border-border bg-surface-elevated/60 p-1 text-xs">
            {["58", "80"].map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setPaperWidth(w)}
                className={cn(
                  "rounded-full px-3 py-1 font-semibold transition-colors cursor-pointer",
                  paperWidth === w
                    ? "bg-brand-accent text-text-on-accent"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {w}mm
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="whatsapp" onClick={handleWhatsApp}>
              <MessageCircle className="h-3.5 w-3.5" />
              WhatsApp
            </Button>
            <Button size="sm" variant="secondary" onClick={handlePdf}>
              <FileDown className="h-3.5 w-3.5" />
              PDF
            </Button>
            <Button size="sm" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" />
              Imprimir
            </Button>
          </div>
        </div>

        <div className="flex justify-center rounded-2xl border border-border bg-zinc-100 p-4 dark:bg-zinc-950/70">
          <div
            className={cn(
              "thermal-print-area rounded-lg bg-white p-4 font-mono text-[11px] leading-snug text-zinc-900 shadow-sm",
              paperWidth === "58" ? "thermal-receipt-58" : "thermal-receipt-80"
            )}
          >
            <div className="border-b border-dashed border-zinc-400 pb-2 text-center">
              {storeInfo?.logo_base64 ? (
                <img
                  src={storeInfo.logo_base64}
                  alt=""
                  className="mx-auto mb-1.5 h-10 w-auto object-contain"
                />
              ) : null}
              <p className="text-sm font-bold uppercase tracking-wide">{companyName}</p>
              {storeInfo?.direccion ? (
                <p className="text-[10px] text-zinc-600">{storeInfo.direccion}</p>
              ) : null}
              {storeInfo?.cuit ? (
                <p className="text-[10px] text-zinc-600">CUIT: {storeInfo.cuit}</p>
              ) : null}
              <p className="mt-1 font-semibold">COMPROBANTE X #{formattedNumber}</p>
              <p className="text-[10px] text-zinc-600">
                {formatDateTime(receipt.fecha)} · Cajero: {receipt.cajero || "—"}
              </p>
              {receipt.cliente_nombre ? (
                <p className="text-[10px] text-zinc-700">Cliente: {receipt.cliente_nombre}</p>
              ) : null}
            </div>

            <div className="space-y-1.5 border-b border-dashed border-zinc-400 py-2">
              {(receipt.items || []).map((item, idx) => (
                <div key={idx}>
                  <div className="flex justify-between gap-2 font-medium">
                    <span className="truncate">{item.nombre}</span>
                    <span className="shrink-0 tabular-nums">
                      {formatMoney(item.total, currency)}
                    </span>
                  </div>
                  <p className="text-[10px] text-zinc-600 tabular-nums">
                    {item.cantidad} x {formatMoney(item.precio_unitario, currency)}
                  </p>
                </div>
              ))}
            </div>

            <div className="space-y-1 border-b border-dashed border-zinc-400 py-2 tabular-nums">
              <div className="flex justify-between text-[10px]">
                <span>Subtotal</span>
                <span>{formatMoney(receipt.subtotal, currency)}</span>
              </div>
              {Number(receipt.descuento || 0) > 0 ? (
                <div className="flex justify-between text-[10px]">
                  <span>Descuento</span>
                  <span>-{formatMoney(receipt.descuento, currency)}</span>
                </div>
              ) : null}
              <div className="flex justify-between pt-0.5 text-sm font-bold">
                <span>TOTAL</span>
                <span>{formatMoney(receipt.total, currency)}</span>
              </div>
            </div>

            <div className="space-y-0.5 border-b border-dashed border-zinc-400 py-2 text-[10px] tabular-nums">
              <p className="font-semibold uppercase">Medios de pago</p>
              {(receipt.pagos || []).map((p, idx) => (
                <div key={idx} className="flex justify-between">
                  <span>{PAYMENT_METHOD_LABELS[p.metodo] || p.metodo}</span>
                  <span>{formatMoney(p.monto, currency)}</span>
                </div>
              ))}
            </div>

            <div className="pt-2 text-center text-[9px] text-zinc-600">
              <p>{storeInfo?.pie_ticket || "¡Gracias por su compra!"}</p>
              <p className="mt-0.5">DOCUMENTO NO VÁLIDO COMO FACTURA FISCAL</p>
              <div className="mt-1.5 flex items-center justify-center gap-1.5 text-zinc-900">
                <span className="text-[8px] uppercase tracking-wider text-zinc-500">
                  Emitido con
                </span>
                <AdrevLogo variant="pos" monochrome className="h-2.5 w-auto text-zinc-900" />
              </div>
            </div>
          </div>
        </div>

        <div className="no-print flex justify-end">
          <Button variant="secondary" onClick={onClose}>
            <Receipt className="h-4 w-4" />
            {justPaid ? "Nueva venta" : "Cerrar"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
