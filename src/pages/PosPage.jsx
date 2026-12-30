import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Barcode,
  CheckCircle2,
  CreditCard,
  History,
  Lock,
  Minus,
  Plus,
  Receipt,
  Search,
  ShoppingCart,
  Trash2,
  XCircle,
} from "lucide-react";
import { Badge, Button, Card, Input, Modal } from "../components/ui/Primitives";
import { ThermalReceiptModal } from "../components/pos/ThermalReceiptModal";
import { useThemeAppearance } from "../components/theme/ThemeAppearanceProvider";
import {
  completeSale,
  getOpenShift,
  listCategories,
  listCustomers,
  listProducts,
  listReceipts,
  voidSale,
} from "../lib/posDb";
import { PAYMENT_METHOD_LABELS } from "../lib/exportImport";
import {
  normalizePlu,
  parseBarcodeInput,
  playScanFeedback,
} from "../lib/barcodeParser";
import { cn, formatDateTime, formatMoney } from "../lib/format";

const PAYMENT_OPTIONS = [
  { id: "cash", label: "Efectivo" },
  { id: "debit", label: "Débito" },
  { id: "credit", label: "Crédito" },
  { id: "transfer", label: "Transferencia" },
  { id: "qr", label: "QR" },
  { id: "credit_account", label: "Fiado / Cta. Cte." },
];

export default function PosPage({ user, onDataChanged }) {
  const { storeInfo } = useThemeAppearance();
  const currency = storeInfo.moneda || "ARS";
  const isAdmin = user?.rol === "CREADOR" || user?.rol === "ADMINISTRADOR";
  const maxDiscountPct = Number(user?.tope_descuento ?? (isAdmin ? 100 : 5));

  const [tab, setTab] = useState("register");
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [receipts, setReceipts] = useState([]);
  const [activeShift, setActiveShift] = useState(null);

  const [search, setSearch] = useState("");
  const [selectedCat, setSelectedCat] = useState("all");
  const [cart, setCart] = useState([]);
  const [discountStr, setDiscountStr] = useState("0");
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [payments, setPayments] = useState([
    { id: "p-1", metodo: "cash", monto: "" },
  ]);
  const [cashTendered, setCashTendered] = useState("");

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [activeReceipt, setActiveReceipt] = useState(null);
  const [receiptMeta, setReceiptMeta] = useState({ justPaid: false, changeAmount: 0 });
  const [voidTarget, setVoidTarget] = useState(null);
  const [voidReason, setVoidReason] = useState("");

  const searchRef = useRef(null);
  const hidBufferRef = useRef({ value: "", lastTs: 0 });

  const loadAll = useCallback(async () => {
    const [p, c, cu, r, sh] = await Promise.all([
      listProducts(),
      listCategories(),
      listCustomers(),
      listReceipts(),
      getOpenShift(),
    ]);
    setProducts(p);
    setCategories(c);
    setCustomers(cu);
    setReceipts(r);
    setActiveShift(sh);
  }, []);

  useEffect(() => {
    loadAll();
    searchRef.current?.focus();
  }, [loadAll]);

  const addToCart = useCallback((item, qtyToAdd = 1) => {
    setFeedback(null);
    if (Number(item.stock) <= 0) {
      setFeedback({ type: "error", message: `Sin stock para ${item.nombre}.` });
      return false;
    }
    let blocked = false;
    setCart((prev) => {
      const existing = prev.find((c) => Number(c.id) === Number(item.id));
      if (existing) {
        if (existing.cantidad >= item.stock) {
          blocked = true;
          setFeedback({
            type: "error",
            message: `Stock máximo alcanzado (${item.stock}) para ${item.nombre}.`,
          });
          return prev;
        }
        const nextQty = Math.min(
          Number(item.stock),
          Math.round((existing.cantidad + qtyToAdd) * 1000) / 1000
        );
        return prev.map((c) =>
          Number(c.id) === Number(item.id) ? { ...c, cantidad: nextQty } : c
        );
      }
      return [
        ...prev,
        {
          id: item.id,
          nombre: item.nombre,
          precio: Number(item.precio),
          costo: Number(item.costo || 0),
          cantidad: Math.min(Number(item.stock), qtyToAdd),
          max_stock: Number(item.stock),
          pesable: Boolean(item.pesable),
        },
      ];
    });
    if (!blocked) {
      setPayments((prev) =>
        prev.length === 1 && prev[0]?.monto !== ""
          ? [{ ...prev[0], monto: "" }]
          : prev
      );
    }
    return !blocked;
  }, []);

  const handleBarcodeLookup = useCallback(
    (rawCode) => {
      const cleaned = String(rawCode || "").trim();
      const code = cleaned.toLowerCase();
      if (!code) return false;

      let match = products.find(
        (p) =>
          (p.codigo_barras && p.codigo_barras.toLowerCase() === code) ||
          (p.sku && p.sku.toLowerCase() === code)
      );
      let qty = 1;
      let note = "";

      const parsed = parseBarcodeInput(cleaned);
      if (!match && parsed.kind !== "standard") {
        const pluNorm = normalizePlu(parsed.plu);
        match = products.find((p) => {
          const skuN = p.sku ? normalizePlu(p.sku) : "";
          const bcN = p.codigo_barras ? normalizePlu(p.codigo_barras) : "";
          return skuN === pluNorm || bcN === pluNorm;
        });
        if (match) {
          if (parsed.kind === "scale_weight") {
            qty = parsed.weightKg;
            note = ` (${qty.toFixed(3)} kg)`;
          } else if (Number(match.precio) > 0) {
            qty = Math.round((parsed.totalAmount / Number(match.precio)) * 1000) / 1000;
            note = ` (${formatMoney(parsed.totalAmount, currency)} · ${qty.toFixed(3)} kg)`;
          }
        }
      }

      if (!match) {
        playScanFeedback(false);
        setFeedback({ type: "error", message: `Código "${cleaned}" no encontrado.` });
        return false;
      }

      const ok = addToCart(match, qty);
      playScanFeedback(ok);
      if (ok) {
        setFeedback({ type: "success", message: `Agregado: ${match.nombre}${note}` });
      }
      return ok;
    },
    [products, addToCart, currency]
  );

  const subtotal = useMemo(
    () => Math.round(cart.reduce((s, it) => s + it.precio * it.cantidad, 0) * 100) / 100,
    [cart]
  );
  const descuento = Math.max(0, Number(discountStr || 0));
  const total = Math.max(0, Math.round((subtotal - descuento) * 100) / 100);
  const discountPct = subtotal > 0 ? (descuento / subtotal) * 100 : 0;
  const discountExceeds = !isAdmin && discountPct > maxDiscountPct + 0.01;

  const assignedTotal = useMemo(() => {
    if (payments.length === 1 && String(payments[0].monto).trim() === "") return total;
    return (
      Math.round(
        payments.reduce((s, p) => s + Math.max(0, Number(p.monto || 0)), 0) * 100
      ) / 100
    );
  }, [payments, total]);

  const paymentDelta = Math.round((total - assignedTotal) * 100) / 100;
  const usesCredit = payments.some((p) => p.metodo === "credit_account");
  const usesCash = payments.some((p) => p.metodo === "cash");
  const cashPortion =
    payments.length === 1 &&
    payments[0].metodo === "cash" &&
    String(payments[0].monto).trim() === ""
      ? total
      : payments
          .filter((p) => p.metodo === "cash")
          .reduce((s, p) => s + Math.max(0, Number(p.monto || 0)), 0);
  const parsedTendered = Number(cashTendered || 0);
  const cashChange =
    usesCash && cashTendered.trim() !== "" && parsedTendered > cashPortion
      ? Math.round((parsedTendered - cashPortion) * 100) / 100
      : 0;

  const selectedCustomer = useMemo(
    () => customers.find((c) => Number(c.id) === Number(selectedCustomerId)) || null,
    [customers, selectedCustomerId]
  );

  const handleCheckout = useCallback(async () => {
    if (busy) return;
    setFeedback(null);

    if (cart.length === 0) {
      setFeedback({ type: "error", message: "El carrito está vacío." });
      return;
    }
    if (discountExceeds) {
      setFeedback({
        type: "error",
        message: `El descuento supera tu tope permitido (${maxDiscountPct}%).`,
      });
      return;
    }
    if (usesCredit && !selectedCustomer) {
      setFeedback({
        type: "error",
        message: "Seleccioná un cliente para cobrar en Cuenta Corriente / Fiado.",
      });
      return;
    }
    if (Math.abs(paymentDelta) > 0.01) {
      setFeedback({
        type: "error",
        message:
          paymentDelta > 0
            ? `Falta asignar ${formatMoney(paymentDelta, currency)} en medios de pago.`
            : `Los pagos superan el total por ${formatMoney(Math.abs(paymentDelta), currency)}.`,
      });
      return;
    }

    const normalizedPayments =
      payments.length === 1 && String(payments[0].monto).trim() === ""
        ? [{ metodo: payments[0].metodo, monto: total }]
        : payments
            .filter((p) => Number(p.monto) > 0)
            .map((p) => ({
              metodo: p.metodo,
              monto: Math.round(Number(p.monto) * 100) / 100,
            }));

    setBusy(true);
    try {
      const receipt = await completeSale({
        turnoId: activeShift?.id || null,
        cliente: selectedCustomer,
        items: cart,
        descuento,
        pagos: normalizedPayments,
        usuario: user,
      });

      const finalChange = cashChange;
      setCart([]);
      setDiscountStr("0");
      setCashTendered("");
      setSelectedCustomerId("");
      setPayments([{ id: "p-1", metodo: "cash", monto: "" }]);
      setReceiptMeta({ justPaid: true, changeAmount: finalChange });
      setActiveReceipt(receipt);
      setFeedback({
        type: "success",
        message: `Pago realizado con éxito · Comprobante #${String(receipt.numero).padStart(6, "0")}.`,
      });
      await loadAll();
      onDataChanged?.();
      searchRef.current?.focus();
    } catch (err) {
      console.error("Error cobrando venta:", err);
      setFeedback({ type: "error", message: "No se pudo registrar la venta." });
    } finally {
      setBusy(false);
    }
  }, [
    busy,
    cart,
    discountExceeds,
    maxDiscountPct,
    usesCredit,
    selectedCustomer,
    paymentDelta,
    currency,
    payments,
    total,
    activeShift,
    descuento,
    user,
    cashChange,
    loadAll,
    onDataChanged,
  ]);

  // Global USB/Bluetooth HID scanner + F9 shortcut
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "F9") {
        e.preventDefault();
        handleCheckout();
        return;
      }
      const tag = e.target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const now = Date.now();
      const buf = hidBufferRef.current;
      if (e.key === "Enter") {
        if (buf.value.length >= 4 && now - buf.lastTs < 250) {
          e.preventDefault();
          handleBarcodeLookup(buf.value);
        }
        buf.value = "";
        buf.lastTs = 0;
        return;
      }
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        buf.value = now - buf.lastTs > 140 ? e.key : buf.value + e.key;
        buf.lastTs = now;
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleBarcodeLookup, handleCheckout]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCat !== "all" && Number(p.categoria_id) !== Number(selectedCat)) {
        return false;
      }
      if (!q) return true;
      return (
        p.nombre.toLowerCase().includes(q) ||
        (p.codigo_barras && p.codigo_barras.toLowerCase().includes(q)) ||
        (p.sku && p.sku.toLowerCase().includes(q))
      );
    });
  }, [products, search, selectedCat]);

  async function confirmVoid() {
    if (!voidTarget) return;
    await voidSale(voidTarget, voidReason || "Anulación manual", user);
    setVoidTarget(null);
    setVoidReason("");
    setFeedback({ type: "success", message: "Venta anulada y stock restaurado." });
    await loadAll();
    onDataChanged?.();
  }

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-full border border-border bg-surface-elevated/50 p-1 text-xs">
          <button
            type="button"
            onClick={() => setTab("register")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 font-semibold cursor-pointer transition-colors",
              tab === "register"
                ? "bg-brand-accent text-text-on-accent"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            Mostrador
          </button>
          <button
            type="button"
            onClick={() => setTab("history")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 font-semibold cursor-pointer transition-colors",
              tab === "history"
                ? "bg-brand-accent text-text-on-accent"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <History className="h-3.5 w-3.5" />
            Ventas recientes ({receipts.length})
          </button>
        </div>

        {!activeShift ? (
          <Link to="/caja" className="inline-flex items-center gap-2 rounded-full border border-amber-500/40 bg-amber-500/12 px-3.5 py-1.5 text-xs font-semibold text-amber-500 dark:text-amber-300">
            <Lock className="h-3.5 w-3.5" />
            Sin turno de caja abierto · Abrir caja
          </Link>
        ) : (
          <Badge tone="success">Turno #{activeShift.id} abierto</Badge>
        )}
      </div>

      {tab === "register" ? (
        <div className="grid min-w-0 gap-4 lg:grid-cols-12">
          {/* Catalog */}
          <div className="min-w-0 space-y-3 lg:col-span-7">
            <Card className="min-w-0 overflow-hidden p-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  ref={searchRef}
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && search.trim()) {
                      e.preventDefault();
                      if (handleBarcodeLookup(search)) {
                        setSearch("");
                      } else if (filteredProducts.length === 1) {
                        addToCart(filteredProducts[0], 1);
                        setSearch("");
                      }
                    }
                  }}
                  placeholder="Buscar por nombre o escanear código de barras / balanza (Enter)..."
                  className="h-11 w-full rounded-xl border border-border bg-background/70 pl-10 pr-10 text-sm text-foreground placeholder:text-muted-foreground focus:border-brand-accent focus:outline-none"
                />
                <Barcode className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              </div>

              <div className="mt-3 flex min-w-0 max-w-full gap-1.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setSelectedCat("all")}
                  className={cn(
                    "shrink-0 rounded-full px-3 py-1 text-xs font-semibold cursor-pointer",
                    selectedCat === "all"
                      ? "bg-brand-accent text-text-on-accent"
                      : "border border-border bg-background/60 text-muted-foreground hover:text-foreground"
                  )}
                >
                  Todos ({products.length})
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCat(String(cat.id))}
                    className={cn(
                      "shrink-0 rounded-full px-3 py-1 text-xs font-semibold cursor-pointer",
                      String(selectedCat) === String(cat.id)
                        ? "bg-brand-accent text-text-on-accent"
                        : "border border-border bg-background/60 text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {cat.nombre}
                  </button>
                ))}
              </div>
            </Card>

            {filteredProducts.length === 0 ? (
              <Card className="py-12 text-center text-sm text-muted-foreground">
                No hay productos que coincidan con la búsqueda.
              </Card>
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
                {filteredProducts.map((p) => {
                  const out = Number(p.stock) <= 0;
                  const low = !out && Number(p.stock) <= Number(p.stock_minimo ?? 4);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      disabled={out}
                      onClick={() => addToCart(p, 1)}
                      className={cn(
                        "glass-surface flex flex-col justify-between rounded-2xl p-3.5 text-left transition-colors",
                        out
                          ? "cursor-not-allowed opacity-50"
                          : "cursor-pointer hover:border-brand-accent/60"
                      )}
                    >
                      <div className="space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <span className="line-clamp-2 text-sm font-semibold text-foreground">
                            {p.nombre}
                          </span>
                          <Badge
                            tone={out ? "danger" : low ? "warning" : "neutral"}
                            className="shrink-0 tabular-nums"
                          >
                            {p.stock}
                          </Badge>
                        </div>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {p.categoria_nombre}
                        </p>
                      </div>
                      <div className="mt-3 flex items-baseline justify-between gap-2 border-t border-border/50 pt-2">
                        <span className="truncate font-mono text-[10px] text-muted-foreground">
                          {p.codigo_barras || p.sku || "—"}
                        </span>
                        <span className="font-mono text-base font-bold text-brand-accent tabular-nums">
                          {formatMoney(p.precio, currency)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Ticket */}
          <div className="min-w-0 lg:col-span-5">
            <Card className="p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div className="flex items-center gap-2">
                  <ShoppingCart className="h-4 w-4 text-brand-accent" />
                  <h2 className="text-sm font-bold text-foreground">Ticket en curso</h2>
                </div>
                {cart.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setCart([]);
                      setPayments([{ id: "p-1", metodo: "cash", monto: "" }]);
                    }}
                    className="text-xs font-semibold text-danger hover:underline cursor-pointer"
                  >
                    Vaciar ({cart.length})
                  </button>
                ) : null}
              </div>

              {cart.length === 0 ? (
                <p className="py-8 text-center text-xs text-muted-foreground">
                  Hacé clic en un producto o pasá el lector de código de barras.
                </p>
              ) : (
                <div className="max-h-[260px] space-y-2 overflow-y-auto pr-1">
                  {cart.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background/50 p-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-foreground">
                          {item.nombre}
                        </p>
                        <p className="text-[11px] text-muted-foreground tabular-nums">
                          {formatMoney(item.precio, currency)} c/u · Máx: {item.max_stock}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setCart((prev) =>
                              prev
                                .map((c) =>
                                  c.id === item.id ? { ...c, cantidad: c.cantidad - 1 } : c
                                )
                                .filter((c) => c.cantidad > 0)
                            )
                          }
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-surface cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <input
                          type="number"
                          step={item.pesable ? "0.01" : "1"}
                          min="0.01"
                          max={item.max_stock}
                          value={item.cantidad}
                          onChange={(e) => {
                            const v = Math.min(item.max_stock, Math.max(0, Number(e.target.value || 0)));
                            setCart((prev) =>
                              prev.map((c) => (c.id === item.id ? { ...c, cantidad: v } : c))
                            );
                          }}
                          className="h-7 w-12 rounded-lg border border-border bg-surface text-center font-mono text-xs font-semibold text-foreground tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setCart((prev) =>
                              prev.map((c) =>
                                c.id === item.id
                                  ? { ...c, cantidad: Math.min(c.max_stock, c.cantidad + 1) }
                                  : c
                              )
                            )
                          }
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-surface cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setCart((prev) => prev.filter((c) => c.id !== item.id))}
                          className="ml-0.5 text-muted-foreground hover:text-danger cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5 border-t border-border pt-3">
                <Input
                  label={`Descuento (${currency})`}
                  type="number"
                  min="0"
                  step="0.01"
                  value={discountStr}
                  onChange={(e) => setDiscountStr(e.target.value)}
                  error={discountExceeds ? `Tope máx ${maxDiscountPct}%` : undefined}
                />
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-foreground">
                    Cliente {usesCredit ? "(Fiado)" : "(Opcional)"}
                  </label>
                  <select
                    value={selectedCustomerId}
                    onChange={(e) => setSelectedCustomerId(e.target.value)}
                    className="h-10 w-full rounded-xl border border-border bg-background/70 px-2.5 text-xs text-foreground"
                  >
                    <option value="">Consumidor Final</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombre}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-2 border-t border-border pt-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <CreditCard className="h-3.5 w-3.5 text-brand-accent" />
                    Medios de pago
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setPayments((prev) => {
                        const norm =
                          prev.length === 1 && String(prev[0].monto).trim() === ""
                            ? [{ ...prev[0], monto: String(total) }]
                            : prev;
                        return [
                          ...norm,
                          {
                            id: `p-${Date.now()}`,
                            metodo: "transfer",
                            monto: paymentDelta > 0 ? String(paymentDelta) : "",
                          },
                        ];
                      })
                    }
                    className="text-xs font-semibold text-brand-accent hover:underline cursor-pointer"
                  >
                    + Combinar
                  </button>
                </div>

                {payments.map((p, idx) => (
                  <div key={p.id} className="flex items-center gap-2">
                    <select
                      value={p.metodo}
                      onChange={(e) =>
                        setPayments((prev) =>
                          prev.map((row) =>
                            row.id === p.id ? { ...row, metodo: e.target.value } : row
                          )
                        )
                      }
                      className="h-9 flex-1 rounded-xl border border-border bg-background/70 px-2.5 text-xs text-foreground"
                    >
                      {PAYMENT_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder={payments.length === 1 && idx === 0 ? String(total) : "Monto"}
                      value={p.monto}
                      onChange={(e) =>
                        setPayments((prev) =>
                          prev.map((row) =>
                            row.id === p.id ? { ...row, monto: e.target.value } : row
                          )
                        )
                      }
                      className="h-9 w-28 rounded-xl border border-border bg-background/70 px-2.5 text-right font-mono text-xs font-semibold text-foreground tabular-nums"
                    />
                    {payments.length > 1 ? (
                      <button
                        type="button"
                        onClick={() => setPayments((prev) => prev.filter((row) => row.id !== p.id))}
                        className="text-muted-foreground hover:text-danger cursor-pointer"
                      >
                        <XCircle className="h-4 w-4" />
                      </button>
                    ) : null}
                  </div>
                ))}

                {usesCash && total > 0 ? (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background/50 px-3 py-2 text-xs">
                    <span className="text-muted-foreground">Paga con:</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="0"
                        value={cashTendered}
                        onChange={(e) => setCashTendered(e.target.value)}
                        placeholder="Billete"
                        className="h-7 w-24 rounded-lg border border-border bg-surface px-2 text-right font-mono text-xs tabular-nums"
                      />
                      <span className="font-mono font-bold text-emerald-500 tabular-nums">
                        Vuelto: {formatMoney(cashChange, currency)}
                      </span>
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="space-y-1 border-t border-border pt-3 text-xs tabular-nums">
                <div className="flex justify-between text-muted-foreground">
                  <span>Subtotal</span>
                  <span>{formatMoney(subtotal, currency)}</span>
                </div>
                {descuento > 0 ? (
                  <div className="flex justify-between text-amber-500">
                    <span>Descuento</span>
                    <span>-{formatMoney(descuento, currency)}</span>
                  </div>
                ) : null}
                <div className="flex items-baseline justify-between pt-1">
                  <span className="text-sm font-bold text-foreground">Total</span>
                  <span className="font-mono text-2xl font-bold text-brand-accent">
                    {formatMoney(total, currency)}
                  </span>
                </div>
              </div>

              {Math.abs(paymentDelta) > 0.01 ? (
                <div className="flex items-center justify-between rounded-xl border border-amber-500/40 bg-amber-500/12 px-3 py-2 text-xs text-amber-500 dark:text-amber-300">
                  <span>
                    {paymentDelta > 0
                      ? `Falta asignar: ${formatMoney(paymentDelta, currency)}`
                      : `Excedente: ${formatMoney(Math.abs(paymentDelta), currency)}`}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setPayments([{ id: "p-1", metodo: payments[0]?.metodo || "cash", monto: "" }])
                    }
                    className="font-semibold underline cursor-pointer"
                  >
                    Igualar al total
                  </button>
                </div>
              ) : null}

              {feedback ? (
                <div
                  className={cn(
                    "flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium",
                    feedback.type === "error"
                      ? "border-red-500/40 bg-red-500/12 text-red-500 dark:text-red-300"
                      : "border-emerald-500/40 bg-emerald-500/12 text-emerald-600 dark:text-emerald-300"
                  )}
                >
                  {feedback.type === "error" ? (
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                  )}
                  <span>{feedback.message}</span>
                </div>
              ) : null}

              <Button
                size="lg"
                className="w-full"
                disabled={busy || cart.length === 0 || discountExceeds}
                onClick={handleCheckout}
              >
                <Receipt className="h-4 w-4" />
                {busy ? "Procesando venta..." : "Cobrar y emitir ticket (F9)"}
              </Button>
            </Card>
          </div>
        </div>
      ) : (
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-bold text-foreground">Comprobantes recientes</h2>
            <Badge tone="neutral">{receipts.length}</Badge>
          </div>
          {receipts.length === 0 ? (
            <p className="py-10 text-center text-xs text-muted-foreground">
              Todavía no hay comprobantes emitidos.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="py-2 pr-3">Ticket</th>
                    <th className="py-2 px-3">Fecha / Cajero</th>
                    <th className="py-2 px-3">Medios</th>
                    <th className="py-2 px-3">Estado</th>
                    <th className="py-2 px-3 text-right">Total</th>
                    <th className="py-2 pl-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {receipts.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2.5 pr-3 font-mono font-semibold text-foreground">
                        #{String(r.numero).padStart(6, "0")}
                      </td>
                      <td className="py-2.5 px-3">
                        <p>{formatDateTime(r.fecha)}</p>
                        <p className="text-[11px] text-muted-foreground">{r.cajero}</p>
                      </td>
                      <td className="py-2.5 px-3 text-muted-foreground">
                        {(r.pagos || [])
                          .map((p) => PAYMENT_METHOD_LABELS[p.metodo] || p.metodo)
                          .join(" + ")}
                      </td>
                      <td className="py-2.5 px-3">
                        <Badge tone={r.estado === "voided" ? "danger" : "success"}>
                          {r.estado === "voided" ? "Anulada" : "Confirmada"}
                        </Badge>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums">
                        {formatMoney(r.total, currency)}
                      </td>
                      <td className="py-2.5 pl-3 text-right">
                        <div className="inline-flex gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setReceiptMeta({ justPaid: false, changeAmount: 0 });
                              setActiveReceipt(r);
                            }}
                          >
                            Ticket / PDF
                          </Button>
                          {isAdmin && r.estado !== "voided" ? (
                            <Button
                              size="sm"
                              variant="danger"
                              onClick={() => setVoidTarget(r)}
                            >
                              Anular
                            </Button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      <ThermalReceiptModal
        open={Boolean(activeReceipt)}
        onClose={() => {
          setActiveReceipt(null);
          setReceiptMeta({ justPaid: false, changeAmount: 0 });
        }}
        receipt={activeReceipt}
        storeInfo={storeInfo}
        justPaid={receiptMeta.justPaid}
        changeAmount={receiptMeta.changeAmount}
      />

      <Modal
        open={Boolean(voidTarget)}
        onClose={() => setVoidTarget(null)}
        title={`Anular Comprobante #${String(voidTarget?.numero || 0).padStart(6, "0")}`}
        subtitle="Se devolverá el stock al inventario y se ajustará la cuenta corriente si corresponde."
      >
        <div className="space-y-4">
          <Input
            label="Motivo de anulación"
            value={voidReason}
            onChange={(e) => setVoidReason(e.target.value)}
            placeholder="Ej: Error de cobro / devolución de cliente"
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setVoidTarget(null)}>
              Cancelar
            </Button>
            <Button variant="danger" onClick={confirmVoid}>
              Confirmar anulación
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
