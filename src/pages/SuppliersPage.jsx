import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  CheckCircle2,
  ClipboardCopy,
  MessageCircle,
  PackageCheck,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Truck,
} from "lucide-react";
import { Badge, Button, Card, CardHeader, CardTitle, Input, Modal } from "../components/ui/Primitives";
import { useThemeAppearance } from "../components/theme/ThemeAppearanceProvider";
import {
  createSupplierOrder,
  deleteSupplier,
  listProducts,
  listPurchases,
  listSupplierOrders,
  listSuppliers,
  receiveSupplierOrder,
  saveSupplier,
} from "../lib/posDb";
import { buildWhatsAppUrl, openExternalUrl } from "../lib/external";
import { cn, formatDateTime, formatMoney, formatNumber } from "../lib/format";

const EMPTY_SUP = { id: null, nombre: "", contacto: "", whatsapp: "", email: "", cuit: "", notas: "" };

export default function SuppliersPage({ user, onDataChanged }) {
  const { storeInfo } = useThemeAppearance();
  const currency = storeInfo.moneda || "ARS";
  const [searchParams] = useSearchParams();

  const [tab, setTab] = useState(searchParams.get("tab") || "pedido");
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [purchases, setPurchases] = useState([]);

  // WhatsApp Order builder state
  const [selectedSupId, setSelectedSupId] = useState(searchParams.get("supplier") || "");
  const [orderItems, setOrderItems] = useState([]);
  const [orderNote, setOrderNote] = useState("");
  const [productToAddId, setProductToAddId] = useState("");
  const [toast, setToast] = useState("");

  // Supplier CRUD modal
  const [supModal, setSupModal] = useState(false);
  const [supForm, setSupForm] = useState(EMPTY_SUP);

  const loadAll = useCallback(async () => {
    const [s, p, o, pu] = await Promise.all([
      listSuppliers(),
      listProducts(),
      listSupplierOrders(),
      listPurchases(),
    ]);
    setSuppliers(s);
    setProducts(p);
    setOrders(o);
    setPurchases(pu);
    setSelectedSupId((prev) => {
      if (prev && s.some((x) => String(x.id) === String(prev))) return prev;
      const fromParam = searchParams.get("supplier");
      if (fromParam && s.some((x) => String(x.id) === String(fromParam))) return fromParam;
      return s[0] ? String(s[0].id) : "";
    });
  }, [searchParams]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const selectedSupplier = useMemo(
    () => suppliers.find((s) => String(s.id) === String(selectedSupId)) || null,
    [suppliers, selectedSupId]
  );

  const supplierProducts = useMemo(
    () =>
      products.filter(
        (p) => selectedSupplier && Number(p.proveedor_id) === Number(selectedSupplier.id)
      ),
    [products, selectedSupplier]
  );

  const unassignedProducts = useMemo(
    () => products.filter((p) => !p.proveedor_id),
    [products]
  );

  const lowStockForSupplier = useMemo(
    () => supplierProducts.filter((p) => Number(p.stock) <= Number(p.stock_minimo ?? 4)),
    [supplierProducts]
  );

  function loadLowStockItems() {
    const items = lowStockForSupplier.map((p) => {
      const target = Math.max(Number(p.stock_minimo ?? 4) * 2, Number(p.stock_minimo ?? 4) + 2);
      const suggested = Math.max(1, Math.ceil(target - Number(p.stock || 0)));
      return {
        producto_id: p.id,
        nombre: p.nombre,
        cantidad: suggested,
        unidad: p.pesable ? "kg" : "u.",
        costo: Number(p.costo || 0),
        stock_actual: Number(p.stock || 0),
      };
    });
    setOrderItems(items);
    if (items.length === 0) {
      setToast("Este proveedor no tiene artículos en stock bajo.");
    } else {
      setToast(`Se cargaron ${items.length} artículos en faltante.`);
    }
  }

  function addProductToOrder() {
    const p = products.find((x) => String(x.id) === String(productToAddId));
    if (!p) return;
    setOrderItems((prev) => {
      if (prev.some((i) => Number(i.producto_id) === Number(p.id))) return prev;
      return [
        ...prev,
        {
          producto_id: p.id,
          nombre: p.nombre,
          cantidad: 1,
          unidad: p.pesable ? "kg" : "u.",
          costo: Number(p.costo || 0),
          stock_actual: Number(p.stock || 0),
        },
      ];
    });
    setProductToAddId("");
  }

  const whatsappMessage = useMemo(() => {
    if (!selectedSupplier) return "";
    const greeting = selectedSupplier.contacto
      ? `Hola ${selectedSupplier.contacto.split(" ")[0]},`
      : `Hola,`;
    const header = [
      `${greeting} te paso el pedido de reposición para *${storeInfo.nombre_comercio}*:`,
      "",
    ];
    const lines = orderItems.map(
      (it) => `• ${it.nombre} — *${it.cantidad} ${it.unidad}*`
    );
    const footer = [
      "",
      orderNote.trim() ? `Nota: ${orderNote.trim()}` : null,
      "Confirmame disponibilidad y total cuando puedas. ¡Muchas gracias!",
    ].filter((x) => x !== null);
    return [...header, ...lines, ...footer].join("\n");
  }, [selectedSupplier, orderItems, orderNote, storeInfo.nombre_comercio]);

  const estimatedOrderTotal = useMemo(
    () =>
      orderItems.reduce(
        (sum, it) => sum + Number(it.costo || 0) * Number(it.cantidad || 0),
        0
      ),
    [orderItems]
  );

  async function handleSendWhatsApp() {
    if (!selectedSupplier || orderItems.length === 0) return;
    const url = buildWhatsAppUrl(selectedSupplier.whatsapp, whatsappMessage);
    await createSupplierOrder({
      supplier: selectedSupplier,
      items: orderItems,
      mensaje: whatsappMessage,
      usuario: user,
    });
    await openExternalUrl(url);
    setOrderItems([]);
    setOrderNote("");
    setToast(`Pedido registrado y abierto en WhatsApp de ${selectedSupplier.nombre}.`);
    await loadAll();
  }

  async function handleCopyMessage() {
    try {
      await navigator.clipboard.writeText(whatsappMessage);
      setToast("Mensaje copiado al portapapeles.");
    } catch {
      setToast("No se pudo copiar automáticamente.");
    }
  }

  async function handleSaveSupplier(e) {
    e.preventDefault();
    await saveSupplier(supForm);
    setSupModal(false);
    setSupForm(EMPTY_SUP);
    setToast("Proveedor guardado.");
    await loadAll();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Proveedores y Pedidos WhatsApp
          </h1>
          <p className="text-xs text-muted-foreground">
            Cada producto se etiqueta con su proveedor para abrir un chat directo con las unidades exactas.
          </p>
        </div>

        <Button
          size="sm"
          onClick={() => {
            setSupForm(EMPTY_SUP);
            setSupModal(true);
          }}
        >
          <Plus className="h-3.5 w-3.5" />
          Nuevo proveedor
        </Button>
      </div>

      <div className="inline-flex flex-wrap rounded-full border border-border bg-surface-elevated/50 p-1 text-xs">
        {[
          { id: "pedido", label: "Hacer Pedido WhatsApp", icon: MessageCircle },
          { id: "proveedores", label: `Proveedores (${suppliers.length})`, icon: Truck },
          { id: "historial", label: `Pedidos y Compras (${orders.length})`, icon: PackageCheck },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 font-semibold cursor-pointer transition-colors",
                tab === t.id
                  ? "bg-brand-accent text-text-on-accent"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {toast ? (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/12 px-4 py-2 text-xs font-semibold text-emerald-600 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4" />
          {toast}
        </div>
      ) : null}

      {/* TAB 1: PEDIDO WHATSAPP */}
      {tab === "pedido" ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Card className="space-y-4 lg:col-span-7">
            <CardHeader className="mb-1">
              <div>
                <CardTitle>Armar pedido por proveedor / corredor</CardTitle>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Elegí el proveedor para filtrar solo sus artículos y evitar mezclar pedidos.
                </p>
              </div>
            </CardHeader>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-foreground">Proveedor / Corredor</label>
                <select
                  value={selectedSupId}
                  onChange={(e) => {
                    setSelectedSupId(e.target.value);
                    setOrderItems([]);
                  }}
                  className="h-10 w-full rounded-xl border border-border bg-background/70 px-3 text-sm text-foreground"
                >
                  {suppliers.length === 0 ? (
                    <option value="">Cargá un proveedor primero</option>
                  ) : (
                    suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nombre} {s.contacto ? `(${s.contacto})` : ""}
                      </option>
                    ))
                  )}
                </select>
              </div>

              {selectedSupplier ? (
                <div className="flex flex-col justify-center rounded-xl border border-border bg-background/50 px-3.5 py-2 text-xs">
                  <span className="font-semibold text-foreground">
                    {selectedSupplier.contacto || "Sin contacto cargado"}
                  </span>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    WA: {selectedSupplier.whatsapp || "Sin número"} · {lowStockForSupplier.length} en faltante
                  </span>
                </div>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                disabled={!selectedSupplier}
                onClick={loadLowStockItems}
              >
                <Sparkles className="h-3.5 w-3.5 text-brand-accent" />
                Cargar faltantes de este proveedor ({lowStockForSupplier.length})
              </Button>

              <div className="flex flex-1 min-w-[240px] items-center gap-2">
                <select
                  value={productToAddId}
                  onChange={(e) => setProductToAddId(e.target.value)}
                  className="h-9 flex-1 rounded-xl border border-border bg-background/70 px-2.5 text-xs text-foreground"
                >
                  <option value="">+ Agregar otro producto al pedido...</option>
                  <optgroup label="Asignados a este proveedor">
                    {supplierProducts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nombre} (Stock: {p.stock})
                      </option>
                    ))}
                  </optgroup>
                  {unassignedProducts.length > 0 ? (
                    <optgroup label="Sin proveedor asignado">
                      {unassignedProducts.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nombre} (Stock: {p.stock})
                        </option>
                      ))}
                    </optgroup>
                  ) : null}
                </select>
                <Button size="sm" variant="outline" onClick={addProductToOrder} disabled={!productToAddId}>
                  Agregar
                </Button>
              </div>
            </div>

            {orderItems.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border py-10 text-center text-xs text-muted-foreground">
                Tocá <strong>“Cargar faltantes de este proveedor”</strong> o elegí productos manualmente para armar el mensaje.
              </div>
            ) : (
              <div className="space-y-2">
                {orderItems.map((it) => (
                  <div
                    key={it.producto_id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background/50 p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-foreground">{it.nombre}</p>
                      <p className="text-[11px] text-muted-foreground tabular-nums">
                        Stock actual: {it.stock_actual} {it.unidad} · Costo ref: {formatMoney(it.costo, currency)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="0.1"
                        step={it.unidad === "kg" ? "0.5" : "1"}
                        value={it.cantidad}
                        onChange={(e) => {
                          const val = Math.max(0.1, Number(e.target.value || 1));
                          setOrderItems((prev) =>
                            prev.map((row) =>
                              row.producto_id === it.producto_id ? { ...row, cantidad: val } : row
                            )
                          );
                        }}
                        className="h-9 w-20 rounded-xl border border-border bg-surface text-center font-mono text-sm font-bold tabular-nums"
                      />
                      <span className="w-6 text-xs text-muted-foreground">{it.unidad}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setOrderItems((prev) =>
                            prev.filter((row) => row.producto_id !== it.producto_id)
                          )
                        }
                        className="text-muted-foreground hover:text-danger cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <Input
              label="Observación / horario de entrega (opcional)"
              value={orderNote}
              onChange={(e) => setOrderNote(e.target.value)}
              placeholder="Ej: Si podés traelo el viernes por la mañana."
            />
          </Card>

          <Card className="flex flex-col justify-between gap-4 lg:col-span-5">
            <div className="space-y-3">
              <CardHeader className="mb-0">
                <CardTitle>Vista previa del mensaje WhatsApp</CardTitle>
                <Badge tone="success">wa.me</Badge>
              </CardHeader>

              <pre className="min-h-[220px] whitespace-pre-wrap rounded-2xl border border-border bg-background/60 p-4 font-sans text-xs leading-relaxed text-foreground">
                {orderItems.length > 0
                  ? whatsappMessage
                  : "Agregá productos al pedido para previsualizar el mensaje listo para enviar."}
              </pre>

              <div className="flex items-center justify-between rounded-xl border border-border bg-background/40 px-3.5 py-2.5 text-xs">
                <span className="text-muted-foreground">Costo estimado del pedido</span>
                <span className="font-mono font-bold text-foreground tabular-nums">
                  {formatMoney(estimatedOrderTotal, currency)}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <Button
                variant="whatsapp"
                size="lg"
                className="w-full"
                disabled={!selectedSupplier || orderItems.length === 0 || !selectedSupplier.whatsapp}
                onClick={handleSendWhatsApp}
              >
                <MessageCircle className="h-4 w-4" />
                Enviar pedido por WhatsApp
              </Button>
              {selectedSupplier && !selectedSupplier.whatsapp ? (
                <p className="text-center text-[11px] text-amber-500">
                  Cargale el número de WhatsApp al proveedor para abrir el chat directo.
                </p>
              ) : null}
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                disabled={orderItems.length === 0}
                onClick={handleCopyMessage}
              >
                <ClipboardCopy className="h-3.5 w-3.5" />
                Copiar texto del pedido
              </Button>
            </div>
          </Card>
        </div>
      ) : null}

      {/* TAB 2: PROVEEDORES CRUD */}
      {tab === "proveedores" ? (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-2.5 pr-3">Empresa</th>
                  <th className="py-2.5 px-3">Corredor / Vendedor</th>
                  <th className="py-2.5 px-3">WhatsApp</th>
                  <th className="py-2.5 px-3">Productos</th>
                  <th className="py-2.5 pl-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {suppliers.map((s) => {
                  const count = products.filter((p) => Number(p.proveedor_id) === Number(s.id)).length;
                  return (
                    <tr key={s.id}>
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-foreground">{s.nombre}</p>
                        {s.notas ? <p className="text-[11px] text-muted-foreground">{s.notas}</p> : null}
                      </td>
                      <td className="py-3 px-3 text-muted-foreground">{s.contacto || "—"}</td>
                      <td className="py-3 px-3 font-mono text-foreground">{s.whatsapp || "—"}</td>
                      <td className="py-3 px-3">
                        <Badge tone="neutral">{count}</Badge>
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="whatsapp"
                            onClick={() => {
                              setSelectedSupId(String(s.id));
                              setOrderItems([]);
                              setTab("pedido");
                            }}
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            Pedir
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setSupForm({
                                id: s.id,
                                nombre: s.nombre,
                                contacto: s.contacto || "",
                                whatsapp: s.whatsapp || "",
                                email: s.email || "",
                                cuit: s.cuit || "",
                                notas: s.notas || "",
                              });
                              setSupModal(true);
                            }}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={async () => {
                              if (!window.confirm(`¿Eliminar proveedor "${s.nombre}"?`)) return;
                              await deleteSupplier(s.id);
                              await loadAll();
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-danger" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}

      {/* TAB 3: HISTORIAL DE PEDIDOS Y COMPRAS */}
      {tab === "historial" ? (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Pedidos enviados por WhatsApp</CardTitle>
              <Badge tone="neutral">{orders.length}</Badge>
            </CardHeader>
            {orders.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">
                Todavía no enviaste pedidos desde el sistema.
              </p>
            ) : (
              <div className="space-y-2.5">
                {orders.map((o) => (
                  <div
                    key={o.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-background/50 p-3.5 text-xs"
                  >
                    <div className="space-y-0.5">
                      <p className="font-semibold text-foreground">
                        #{o.id} · {o.proveedor_nombre}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {formatDateTime(o.fecha)} · {(o.items || []).length} productos
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge tone={o.estado === "recibido" ? "success" : "warning"}>
                        {o.estado === "recibido" ? "Recibido" : "Pendiente"}
                      </Badge>
                      {o.estado !== "recibido" ? (
                        <Button
                          size="sm"
                          onClick={async () => {
                            await receiveSupplierOrder(o, user);
                            setToast(`Pedido #${o.id} recibido y sumado al stock.`);
                            await loadAll();
                            onDataChanged?.();
                          }}
                        >
                          <PackageCheck className="h-3.5 w-3.5" />
                          Recibir mercadería
                        </Button>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Compras registradas ({purchases.length})</CardTitle>
            </CardHeader>
            {purchases.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                Al marcar un pedido como recibido se registra automáticamente acá. (Próximamente: carga de factura desde foto.)
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th className="py-2 pr-3">Fecha</th>
                      <th className="py-2 px-3">Proveedor</th>
                      <th className="py-2 px-3">Ref.</th>
                      <th className="py-2 pl-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {purchases.map((pu) => (
                      <tr key={pu.id}>
                        <td className="py-2 pr-3">{formatDateTime(pu.fecha)}</td>
                        <td className="py-2 px-3 font-medium">{pu.proveedor_nombre || "—"}</td>
                        <td className="py-2 px-3 font-mono">{pu.numero_factura || "—"}</td>
                        <td className="py-2 pl-3 text-right font-mono font-bold tabular-nums">
                          {formatMoney(pu.total, currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      ) : null}

      {/* Supplier Modal */}
      <Modal
        open={supModal}
        onClose={() => setSupModal(false)}
        title={supForm.id ? "Editar proveedor" : "Nuevo proveedor / corredor"}
      >
        <form onSubmit={handleSaveSupplier} className="space-y-3.5">
          <Input
            label="Empresa / Distribuidora *"
            value={supForm.nombre}
            onChange={(e) => setSupForm({ ...supForm, nombre: e.target.value })}
            required
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Corredor / Vendedor"
              value={supForm.contacto}
              onChange={(e) => setSupForm({ ...supForm, contacto: e.target.value })}
              placeholder="Ej: Carlos Méndez"
            />
            <Input
              label="WhatsApp (con característica) *"
              value={supForm.whatsapp}
              onChange={(e) => setSupForm({ ...supForm, whatsapp: e.target.value })}
              placeholder="Ej: 5491155551234"
              className="font-mono"
            />
            <Input
              label="Email"
              type="email"
              value={supForm.email}
              onChange={(e) => setSupForm({ ...supForm, email: e.target.value })}
            />
            <Input
              label="CUIT"
              value={supForm.cuit}
              onChange={(e) => setSupForm({ ...supForm, cuit: e.target.value })}
              className="font-mono"
            />
          </div>
          <Input
            label="Notas / Días de visita"
            value={supForm.notas}
            onChange={(e) => setSupForm({ ...supForm, notas: e.target.value })}
            placeholder="Ej: Pasa martes y viernes antes de las 11 hs"
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setSupModal(false)}>Cancelar</Button>
            <Button type="submit">Guardar proveedor</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
