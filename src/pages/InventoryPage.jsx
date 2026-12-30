import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Archive,
  ArrowUpDown,
  FolderPlus,
  Package,
  Pencil,
  Percent,
  Plus,
  Search,
} from "lucide-react";
import { Badge, Button, Card, Input, Modal } from "../components/ui/Primitives";
import { useThemeAppearance } from "../components/theme/ThemeAppearanceProvider";
import {
  adjustStock,
  bulkUpdatePrices,
  deleteProduct,
  listCategories,
  listProducts,
  listSuppliers,
  saveCategory,
  saveProduct,
} from "../lib/posDb";
import { formatMoney, formatNumber } from "../lib/format";

const EMPTY_FORM = {
  id: null,
  nombre: "",
  sku: "",
  codigo_barras: "",
  categoria_id: "",
  proveedor_id: "",
  costo: "0",
  precio: "",
  stock: "0",
  stock_minimo: "4",
  unidad: "unit",
  pesable: false,
  vencimiento: "",
};

export default function InventoryPage({ user, onDataChanged }) {
  const { storeInfo } = useThemeAppearance();
  const currency = storeInfo.moneda || "ARS";
  const isAdmin = user?.rol === "CREADOR" || user?.rol === "ADMINISTRADOR";

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);

  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("");
  const [supFilter, setSupFilter] = useState("");
  const [lowOnly, setLowOnly] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [catOpen, setCatOpen] = useState(false);
  const [newCat, setNewCat] = useState("");
  const [adjustTarget, setAdjustTarget] = useState(null);
  const [adjustDelta, setAdjustDelta] = useState("");
  const [adjustReason, setAdjustReason] = useState("");
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkPct, setBulkPct] = useState("10");
  const [bulkCat, setBulkCat] = useState("");
  const [bulkSup, setBulkSup] = useState("");
  const [toast, setToast] = useState("");

  const loadAll = useCallback(async () => {
    const [p, c, s] = await Promise.all([
      listProducts(),
      listCategories(),
      listSuppliers(),
    ]);
    setProducts(p);
    setCategories(c);
    setSuppliers(s);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (catFilter && String(p.categoria_id) !== catFilter) return false;
      if (supFilter && String(p.proveedor_id) !== supFilter) return false;
      if (lowOnly && Number(p.stock) > Number(p.stock_minimo ?? 4)) return false;
      if (!q) return true;
      return (
        p.nombre.toLowerCase().includes(q) ||
        (p.codigo_barras && p.codigo_barras.toLowerCase().includes(q)) ||
        (p.sku && p.sku.toLowerCase().includes(q)) ||
        p.proveedor_nombre.toLowerCase().includes(q)
      );
    });
  }, [products, search, catFilter, supFilter, lowOnly]);

  const valuation = useMemo(() => {
    return products.reduce(
      (acc, p) => {
        const s = Math.max(0, Number(p.stock || 0));
        acc.sale += s * Number(p.precio || 0);
        acc.cost += s * Number(p.costo || 0);
        if (Number(p.stock) <= Number(p.stock_minimo ?? 4)) acc.low += 1;
        return acc;
      },
      { sale: 0, cost: 0, low: 0 }
    );
  }, [products]);

  const liveMargin = useMemo(() => {
    const sale = Number(form.precio || 0);
    const cost = Number(form.costo || 0);
    if (sale <= 0) return null;
    return ((sale - cost) / sale) * 100;
  }, [form.precio, form.costo]);

  async function handleSaveProduct(e) {
    e.preventDefault();
    await saveProduct(form, user);
    setFormOpen(false);
    setForm(EMPTY_FORM);
    setToast(form.id ? "Producto actualizado." : "Producto creado en el catálogo.");
    await loadAll();
    onDataChanged?.();
  }

  async function handleCreateCat(e) {
    e.preventDefault();
    if (!newCat.trim()) return;
    await saveCategory(newCat.trim());
    setNewCat("");
    setCatOpen(false);
    setToast("Rubro creado.");
    await loadAll();
  }

  async function handleAdjust(e) {
    e.preventDefault();
    if (!adjustTarget) return;
    await adjustStock(adjustTarget.id, Number(adjustDelta || 0), adjustReason, user);
    setAdjustTarget(null);
    setAdjustDelta("");
    setAdjustReason("");
    setToast("Stock actualizado.");
    await loadAll();
    onDataChanged?.();
  }

  async function handleBulk(e) {
    e.preventDefault();
    const count = await bulkUpdatePrices(
      { percent: Number(bulkPct), categoryId: bulkCat || null, supplierId: bulkSup || null, roundTo: 10 },
      user
    );
    setBulkOpen(false);
    setToast(`Precios actualizados en ${count} productos.`);
    await loadAll();
  }

  return (
    <div className="space-y-5">
      <section className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Inventario y Stock
          </h1>
          <p className="text-xs text-muted-foreground">
            Etiquetá cada artículo por rubro y proveedor para habilitar pedidos automáticos por WhatsApp.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdmin ? (
            <>
              <Button variant="secondary" size="sm" onClick={() => setBulkOpen(true)}>
                <Percent className="h-3.5 w-3.5" />
                Aumento masivo
              </Button>
              <Button variant="outline" size="sm" onClick={() => setCatOpen(true)}>
                <FolderPlus className="h-3.5 w-3.5" />
                Rubro
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  setForm(EMPTY_FORM);
                  setFormOpen(true);
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                Nuevo producto
              </Button>
            </>
          ) : null}
        </div>
      </section>

      {toast ? (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/12 px-4 py-2 text-xs font-semibold text-emerald-600 dark:text-emerald-300">
          {toast}
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Productos activos</p>
          <p className="mt-1 font-mono text-2xl font-bold text-foreground tabular-nums">
            {products.length}
          </p>
        </Card>
        <Card
          className={lowOnly ? "cursor-pointer border-amber-500 p-4" : "cursor-pointer p-4"}
          onClick={() => setLowOnly((v) => !v)}
        >
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Stock bajo</span>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-1 font-mono text-2xl font-bold text-amber-500 tabular-nums">
            {valuation.low}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Valuación (Venta)</p>
          <p className="mt-1 font-mono text-xl font-bold text-foreground tabular-nums">
            {formatMoney(valuation.sale, currency)}
          </p>
        </Card>
        {isAdmin ? (
          <Card className="p-4">
            <p className="text-xs text-muted-foreground">Valuación (Costo)</p>
            <p className="mt-1 font-mono text-xl font-bold text-brand-accent tabular-nums">
              {formatMoney(valuation.cost, currency)}
            </p>
          </Card>
        ) : null}
      </div>

      <Card className="space-y-4 p-4 sm:p-5">
        <div className="flex flex-col gap-2.5 md:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nombre, código de barras, SKU o proveedor..."
              className="h-10 w-full rounded-xl border border-border bg-background/70 pl-10 pr-4 text-sm text-foreground"
            />
          </div>
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="h-10 rounded-xl border border-border bg-background/70 px-3 text-xs font-medium text-foreground"
          >
            <option value="">Todos los rubros</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.nombre}</option>
            ))}
          </select>
          <select
            value={supFilter}
            onChange={(e) => setSupFilter(e.target.value)}
            className="h-10 rounded-xl border border-border bg-background/70 px-3 text-xs font-medium text-foreground"
          >
            <option value="">Todos los proveedores</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>{s.nombre}</option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th className="py-2.5 pr-3">Producto / Código</th>
                <th className="py-2.5 px-3">Rubro</th>
                <th className="py-2.5 px-3">Proveedor</th>
                {isAdmin ? <th className="py-2.5 px-3 text-right">Costo</th> : null}
                <th className="py-2.5 px-3 text-right">Venta</th>
                <th className="py-2.5 px-3 text-right">Stock</th>
                {isAdmin ? <th className="py-2.5 pl-3 text-right">Acciones</th> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-muted-foreground">
                    <Package className="mx-auto mb-2 h-7 w-7 opacity-50" />
                    No se encontraron productos.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => {
                  const isLow = Number(p.stock) <= Number(p.stock_minimo ?? 4);
                  return (
                    <tr key={p.id} className="hover:bg-surface-elevated/40">
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-foreground">{p.nombre}</p>
                        <p className="font-mono text-[11px] text-muted-foreground">
                          {p.codigo_barras || p.sku || "Sin código"}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-muted-foreground">{p.categoria_nombre}</td>
                      <td className="py-3 px-3">
                        <Badge tone={p.proveedor_id ? "neutral" : "warning"}>
                          {p.proveedor_nombre}
                        </Badge>
                      </td>
                      {isAdmin ? (
                        <td className="py-3 px-3 text-right font-mono text-muted-foreground tabular-nums">
                          {formatMoney(p.costo, currency)}
                        </td>
                      ) : null}
                      <td className="py-3 px-3 text-right font-mono font-bold text-foreground tabular-nums">
                        {formatMoney(p.precio, currency)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        <Badge tone={isLow ? "danger" : "success"}>
                          {formatNumber(p.stock)} {p.pesable ? "kg" : "u."}
                        </Badge>
                        <p className="mt-0.5 text-[10px] text-muted-foreground">
                          mín {p.stock_minimo}
                        </p>
                      </td>
                      {isAdmin ? (
                        <td className="py-3 pl-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              title="Ajustar stock"
                              onClick={() => {
                                setAdjustTarget(p);
                                setAdjustDelta("");
                                setAdjustReason("");
                              }}
                            >
                              <ArrowUpDown className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              title="Editar"
                              onClick={() => {
                                setForm({
                                  id: p.id,
                                  nombre: p.nombre,
                                  sku: p.sku || "",
                                  codigo_barras: p.codigo_barras || "",
                                  categoria_id: p.categoria_id ? String(p.categoria_id) : "",
                                  proveedor_id: p.proveedor_id ? String(p.proveedor_id) : "",
                                  costo: String(p.costo || 0),
                                  precio: String(p.precio || 0),
                                  stock: String(p.stock || 0),
                                  stock_minimo: String(p.stock_minimo ?? 4),
                                  unidad: p.unidad || "unit",
                                  pesable: Boolean(p.pesable),
                                  vencimiento: p.vencimiento || "",
                                });
                                setFormOpen(true);
                              }}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              title="Dar de baja"
                              onClick={async () => {
                                if (!window.confirm(`¿Dar de baja "${p.nombre}"?`)) return;
                                await deleteProduct(p, user);
                                await loadAll();
                                onDataChanged?.();
                              }}
                            >
                              <Archive className="h-3.5 w-3.5 text-danger" />
                            </Button>
                          </div>
                        </td>
                      ) : null}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Product Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={form.id ? "Editar producto" : "Nuevo producto"}
        className="max-w-2xl"
      >
        <form onSubmit={handleSaveProduct} className="space-y-4">
          <Input
            label="Nombre del producto *"
            value={form.nombre}
            onChange={(e) => setForm({ ...form, nombre: e.target.value })}
            required
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Código de barras (EAN-13)"
              value={form.codigo_barras}
              onChange={(e) => setForm({ ...form, codigo_barras: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.preventDefault();
              }}
              placeholder="Escaneá con lector USB"
              className="font-mono"
            />
            <Input
              label="SKU / Código PLU balanza"
              value={form.sku}
              onChange={(e) => setForm({ ...form, sku: e.target.value })}
              placeholder="Ej: 00101"
              className="font-mono"
            />
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-foreground">Sector / Rubro</label>
              <select
                value={form.categoria_id}
                onChange={(e) => setForm({ ...form, categoria_id: e.target.value })}
                className="h-10 w-full rounded-xl border border-border bg-background/70 px-3 text-sm text-foreground"
              >
                <option value="">Sin rubro</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.nombre}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-foreground">
                Proveedor asignado (para Pedidos WhatsApp)
              </label>
              <select
                value={form.proveedor_id}
                onChange={(e) => setForm({ ...form, proveedor_id: e.target.value })}
                className="h-10 w-full rounded-xl border border-border bg-background/70 px-3 text-sm text-foreground"
              >
                <option value="">Sin proveedor</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>{s.nombre}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Input
              label={`Costo (${currency})`}
              type="number"
              step="0.01"
              min="0"
              value={form.costo}
              onChange={(e) => setForm({ ...form, costo: e.target.value })}
              className="font-mono"
            />
            <Input
              label={`Precio venta (${currency}) *`}
              type="number"
              step="0.01"
              min="0"
              value={form.precio}
              onChange={(e) => setForm({ ...form, precio: e.target.value })}
              className="font-mono"
              required
            />
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-foreground">Margen en vivo</span>
              <div className="flex h-10 items-center rounded-xl border border-border bg-surface-elevated px-3 font-mono text-sm font-bold text-brand-accent tabular-nums">
                {liveMargin !== null ? `${liveMargin.toFixed(1)}%` : "—"}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {!form.id ? (
              <Input
                label="Stock inicial"
                type="number"
                step="0.001"
                value={form.stock}
                onChange={(e) => setForm({ ...form, stock: e.target.value })}
                className="font-mono"
              />
            ) : (
              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-foreground">Stock actual</span>
                <div className="flex h-10 items-center rounded-xl border border-border bg-surface-elevated px-3 font-mono text-sm tabular-nums text-muted-foreground">
                  {form.stock} (usar Ajuste)
                </div>
              </div>
            )}
            <Input
              label="Stock mínimo (alerta)"
              type="number"
              step="0.001"
              value={form.stock_minimo}
              onChange={(e) => setForm({ ...form, stock_minimo: e.target.value })}
              className="font-mono"
            />
            <Input
              label="Vencimiento"
              type="date"
              value={form.vencimiento}
              onChange={(e) => setForm({ ...form, vencimiento: e.target.value })}
            />
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-foreground cursor-pointer">
            <input
              type="checkbox"
              checked={form.pesable}
              onChange={(e) =>
                setForm({ ...form, pesable: e.target.checked, unidad: e.target.checked ? "kg" : "unit" })
              }
              className="h-4 w-4 accent-brand-accent"
            />
            Producto pesable / se vende por kg
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancelar</Button>
            <Button type="submit">{form.id ? "Guardar cambios" : "Crear producto"}</Button>
          </div>
        </form>
      </Modal>

      {/* Category Modal */}
      <Modal open={catOpen} onClose={() => setCatOpen(false)} title="Nuevo rubro / sector">
        <form onSubmit={handleCreateCat} className="space-y-4">
          <Input
            label="Nombre del rubro *"
            value={newCat}
            onChange={(e) => setNewCat(e.target.value)}
            placeholder="Ej: Panadería, Fiambres, Bebidas"
            required
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCatOpen(false)}>Cancelar</Button>
            <Button type="submit">Guardar rubro</Button>
          </div>
        </form>
      </Modal>

      {/* Stock Adjust Modal */}
      <Modal
        open={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        title={`Ajustar stock · ${adjustTarget?.nombre || ""}`}
        subtitle={`Stock actual: ${adjustTarget?.stock ?? 0}. Usá valores positivos para sumar o negativos para descontar.`}
      >
        <form onSubmit={handleAdjust} className="space-y-4">
          <Input
            label="Cantidad a sumar/restar *"
            type="number"
            step="0.001"
            value={adjustDelta}
            onChange={(e) => setAdjustDelta(e.target.value)}
            placeholder="Ej: 10 o -2"
            required
          />
          <Input
            label="Motivo"
            value={adjustReason}
            onChange={(e) => setAdjustReason(e.target.value)}
            placeholder="Ej: Reposición manual / rotura"
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setAdjustTarget(null)}>Cancelar</Button>
            <Button type="submit">Aplicar ajuste</Button>
          </div>
        </form>
      </Modal>

      {/* Bulk Price Modal */}
      <Modal open={bulkOpen} onClose={() => setBulkOpen(false)} title="Aumento masivo de precios">
        <form onSubmit={handleBulk} className="space-y-4">
          <Input
            label="Porcentaje de ajuste (%)"
            type="number"
            step="0.1"
            value={bulkPct}
            onChange={(e) => setBulkPct(e.target.value)}
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-foreground">Rubro (opcional)</label>
              <select value={bulkCat} onChange={(e) => setBulkCat(e.target.value)} className="h-10 w-full rounded-xl border border-border bg-background/70 px-3 text-xs">
                <option value="">Todos</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-foreground">Proveedor (opcional)</label>
              <select value={bulkSup} onChange={(e) => setBulkSup(e.target.value)} className="h-10 w-full rounded-xl border border-border bg-background/70 px-3 text-xs">
                <option value="">Todos</option>
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setBulkOpen(false)}>Cancelar</Button>
            <Button type="submit">Aplicar (redondeo $10)</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
