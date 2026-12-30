import React, { useEffect, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertCircle,
  CreditCard,
  DollarSign,
  FileSpreadsheet,
  Layers,
  Package,
  TrendingUp,
} from "lucide-react";
import { Badge, Button, Card, CardHeader, CardTitle } from "../components/ui/Primitives";
import { useThemeAppearance } from "../components/theme/ThemeAppearanceProvider";
import { listProducts, listReceipts, listSalesForAnalytics } from "../lib/posDb";
import { PAYMENT_METHOD_LABELS, exportSalesExcel } from "../lib/exportImport";
import { cn, formatCompactMoney, formatMoney, formatNumber } from "../lib/format";

const RANGES = [
  { id: "today", label: "Hoy" },
  { id: "7d", label: "7 días" },
  { id: "30d", label: "30 días" },
  { id: "90d", label: "90 días" },
  { id: "all", label: "Todo" },
];

const PIE_COLORS = ["var(--brand-accent)", "#10b981", "#0ea5e9", "#f59e0b", "#64748b"];

function ChartTooltip({ active, payload, label, currency, mode = "money" }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-border bg-surface px-3 py-2 text-xs shadow-lg">
      {label ? <p className="mb-1 font-semibold text-foreground">{label}</p> : null}
      {payload.map((entry, idx) => (
        <div key={idx} className="flex items-center justify-between gap-4">
          <span className="text-muted-foreground">{entry.name}</span>
          <span className="font-mono font-semibold text-foreground tabular-nums">
            {mode === "units"
              ? formatNumber(entry.value)
              : formatMoney(entry.value, currency)}
          </span>
        </div>
      ))}
    </div>
  );
}

export default function AnalyticsPage() {
  const { storeInfo } = useThemeAppearance();
  const currency = storeInfo.moneda || "ARS";

  const [range, setRange] = useState("30d");
  const [sectorMetric, setSectorMetric] = useState("revenue");
  const [productSort, setProductSort] = useState("qty");
  const [sectorFilter, setSectorFilter] = useState("all");

  const [sales, setSales] = useState([]);
  const [products, setProducts] = useState([]);
  const [receipts, setReceipts] = useState([]);

  useEffect(() => {
    Promise.all([listSalesForAnalytics(), listProducts(), listReceipts()]).then(
      ([s, p, r]) => {
        setSales(s);
        setProducts(p);
        setReceipts(r);
      }
    );
  }, []);

  const rangeStart = useMemo(() => {
    if (range === "all") return null;
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    if (range === "7d") d.setDate(d.getDate() - 6);
    if (range === "30d") d.setDate(d.getDate() - 29);
    if (range === "90d") d.setDate(d.getDate() - 89);
    return d;
  }, [range]);

  const filteredSales = useMemo(() => {
    if (!rangeStart) return sales;
    return sales.filter((s) => new Date(s.fecha) >= rangeStart);
  }, [sales, rangeStart]);

  const filteredReceipts = useMemo(() => {
    const completed = receipts.filter((r) => r.estado === "completed");
    if (!rangeStart) return completed;
    return completed.filter((r) => new Date(r.fecha) >= rangeStart);
  }, [receipts, rangeStart]);

  const summary = useMemo(() => {
    const rev = filteredSales.reduce((s, x) => s + Number(x.total || 0), 0);
    const cost = filteredSales.reduce((s, x) => s + Number(x.costo_total || 0), 0);
    const units = filteredSales.reduce((s, x) => s + Number(x.cantidad || 0), 0);
    const profit = rev - cost;
    return {
      revenue: rev,
      cost,
      profit,
      margin: rev > 0 ? (profit / rev) * 100 : 0,
      units,
      tickets: filteredReceipts.length,
    };
  }, [filteredSales, filteredReceipts]);

  const timeSeries = useMemo(() => {
    const map = new Map();
    for (const s of filteredSales) {
      const label = new Intl.DateTimeFormat("es-AR", {
        day: "2-digit",
        month: "short",
      }).format(new Date(s.fecha));
      const prev = map.get(label) || { label, revenue: 0, profit: 0 };
      const total = Number(s.total || 0);
      prev.revenue += total;
      prev.profit += total - Number(s.costo_total || 0);
      map.set(label, prev);
    }
    return Array.from(map.values());
  }, [filteredSales]);

  const paymentData = useMemo(() => {
    const map = new Map();
    for (const r of filteredReceipts) {
      for (const p of r.pagos || []) {
        map.set(p.metodo, (map.get(p.metodo) || 0) + Number(p.monto || 0));
      }
    }
    return Array.from(map.entries())
      .map(([method, amount]) => ({
        method,
        label: PAYMENT_METHOD_LABELS[method] || method,
        amount: Math.round(amount * 100) / 100,
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [filteredReceipts]);

  const sectorBreakdown = useMemo(() => {
    const map = new Map();
    for (const s of filteredSales) {
      const name = s.categoria_nombre || "Sin rubro";
      const prev = map.get(name) || {
        categoryName: name,
        unitsSold: 0,
        revenue: 0,
        cost: 0,
        ticketSet: new Set(),
      };
      prev.unitsSold += Number(s.cantidad || 0);
      prev.revenue += Number(s.total || 0);
      prev.cost += Number(s.costo_total || 0);
      prev.ticketSet.add(s.comprobante_id || s.id);
      map.set(name, prev);
    }
    const totalRev = Array.from(map.values()).reduce((sum, x) => sum + x.revenue, 0);
    const totalUnits = Array.from(map.values()).reduce((sum, x) => sum + x.unitsSold, 0);
    return Array.from(map.values())
      .map((x) => ({
        categoryName: x.categoryName,
        unitsSold: Math.round(x.unitsSold * 100) / 100,
        salesCount: x.ticketSet.size,
        revenue: Math.round(x.revenue * 100) / 100,
        profit: Math.round((x.revenue - x.cost) * 100) / 100,
        sharePct: totalRev > 0 ? Math.round((x.revenue / totalRev) * 1000) / 10 : 0,
        unitsSharePct: totalUnits > 0 ? Math.round((x.unitsSold / totalUnits) * 1000) / 10 : 0,
      }))
      .sort((a, b) =>
        sectorMetric === "units" ? b.unitsSold - a.unitsSold : b.revenue - a.revenue
      );
  }, [filteredSales, sectorMetric]);

  const topProducts = useMemo(() => {
    const map = new Map();
    for (const s of filteredSales) {
      const id = Number(s.producto_id);
      const prev = map.get(id) || {
        productId: id,
        name: s.producto_nombre,
        categoryName: s.categoria_nombre || "Sin rubro",
        qty: 0,
        revenue: 0,
        cost: 0,
      };
      prev.qty += Number(s.cantidad || 0);
      prev.revenue += Number(s.total || 0);
      prev.cost += Number(s.costo_total || 0);
      map.set(id, prev);
    }
    const base = Array.from(map.values()).map((p) => ({
      ...p,
      qty: Math.round(p.qty * 100) / 100,
      revenue: Math.round(p.revenue * 100) / 100,
      profit: Math.round((p.revenue - p.cost) * 100) / 100,
    }));
    const filtered =
      sectorFilter === "all"
        ? base
        : base.filter((p) => p.categoryName === sectorFilter);
    return filtered.sort((a, b) => {
      if (productSort === "qty") return b.qty - a.qty;
      if (productSort === "profit") return b.profit - a.profit;
      return b.revenue - a.revenue;
    });
  }, [filteredSales, sectorFilter, productSort]);

  const zeroSalesProducts = useMemo(() => {
    const sold = new Set(filteredSales.map((s) => Number(s.producto_id)));
    return products
      .filter((p) => Number(p.stock) > 0 && !sold.has(Number(p.id)))
      .slice(0, 9);
  }, [filteredSales, products]);

  const leaderSector = sectorBreakdown[0] || null;
  const activeBarKey = productSort === "qty" ? "qty" : productSort === "profit" ? "profit" : "revenue";

  async function handleExportExcel() {
    await exportSalesExcel({
      sales: filteredSales,
      sectors: sectorBreakdown,
      products,
      rangeLabel: RANGES.find((r) => r.id === range)?.label || range,
      currency,
      companyName: storeInfo.nombre_comercio,
    });
  }

  return (
    <div className="space-y-5">
      <section className="glass-surface flex flex-col justify-between gap-4 rounded-[22px] p-5 md:flex-row md:items-center">
        <div>
          <Badge tone="accent">Estadísticas locales</Badge>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground">
            Análisis por Sector y Productos
          </h1>
          <p className="text-xs text-muted-foreground">
            Métricas completas sin internet + exportación multi-hoja a Excel (.xlsx).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full border border-border bg-background/60 p-1">
            {RANGES.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setRange(r.id)}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-semibold cursor-pointer transition-colors",
                  range === r.id
                    ? "bg-brand-accent text-text-on-accent"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {r.label}
              </button>
            ))}
          </div>
          <Button size="sm" onClick={handleExportExcel}>
            <FileSpreadsheet className="h-4 w-4" />
            Exportar Excel
          </Button>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="p-4">
          <CardHeader className="mb-1">
            <CardTitle>Facturación</CardTitle>
            <DollarSign className="h-4 w-4 text-brand-accent" />
          </CardHeader>
          <p className="font-mono text-2xl font-bold tabular-nums">{formatMoney(summary.revenue, currency)}</p>
        </Card>
        <Card className="p-4">
          <CardHeader className="mb-1">
            <CardTitle>Ganancia neta</CardTitle>
            <TrendingUp className="h-4 w-4 text-brand-accent" />
          </CardHeader>
          <p className="font-mono text-2xl font-bold text-brand-accent tabular-nums">{formatMoney(summary.profit, currency)}</p>
          <p className="text-[11px] text-muted-foreground">Margen {summary.margin.toFixed(1)}%</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Unidades / kg</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums">{formatNumber(summary.units)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Comprobantes</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums">{summary.tickets}</p>
        </Card>
      </div>

      {/* Time Series + Payment Donut */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader>
            <CardTitle>Evolución de ventas y ganancia</CardTitle>
          </CardHeader>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={timeSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={(v) => formatCompactMoney(v, currency)} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} width={58} />
                <Tooltip content={<ChartTooltip currency={currency} />} />
                <Area type="monotone" dataKey="revenue" name="Facturación" stroke="var(--brand-accent)" fill="var(--brand-accent-soft)" strokeWidth={2} />
                <Area type="monotone" dataKey="profit" name="Ganancia" stroke="#10b981" fill="rgba(16,185,129,0.12)" strokeWidth={1.8} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-brand-accent" />
              Medios de pago
            </CardTitle>
          </CardHeader>
          {paymentData.length === 0 ? (
            <p className="py-16 text-center text-xs text-muted-foreground">Sin pagos en el período.</p>
          ) : (
            <div className="space-y-3">
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={paymentData} dataKey="amount" nameKey="label" innerRadius={46} outerRadius={72} paddingAngle={2}>
                      {paymentData.map((e, i) => (
                        <Cell key={e.method} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip content={<ChartTooltip currency={currency} />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-1.5 text-xs">
                {paymentData.map((p, i) => (
                  <div key={p.method} className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }} />
                      {p.label}
                    </span>
                    <span className="font-mono font-semibold tabular-nums">{formatMoney(p.amount, currency)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* Sector / Rubro */}
      <Card>
        <CardHeader className="flex-wrap gap-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-brand-accent" />
              Rendimiento por Sector / Rubro
            </CardTitle>
            <p className="text-xs text-muted-foreground">Panadería, almacén, bebidas, fiambres, limpieza, etc.</p>
          </div>
          <div className="inline-flex rounded-xl border border-border bg-background/60 p-1 text-xs">
            <button
              type="button"
              onClick={() => setSectorMetric("revenue")}
              className={cn("rounded-lg px-3 py-1 font-semibold cursor-pointer", sectorMetric === "revenue" ? "bg-brand-accent text-text-on-accent" : "text-muted-foreground")}
            >
              Facturación ($)
            </button>
            <button
              type="button"
              onClick={() => setSectorMetric("units")}
              className={cn("rounded-lg px-3 py-1 font-semibold cursor-pointer", sectorMetric === "units" ? "bg-brand-accent text-text-on-accent" : "text-muted-foreground")}
            >
              Unidades / kg
            </button>
          </div>
        </CardHeader>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            {leaderSector ? (
              <div className="rounded-2xl border border-brand-accent/40 bg-background/50 p-4 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] uppercase text-brand-accent">Rubro líder</span>
                  <Badge tone="accent">
                    {sectorMetric === "units" ? leaderSector.unitsSharePct : leaderSector.sharePct}%
                  </Badge>
                </div>
                <p className="text-xl font-bold text-foreground">{leaderSector.categoryName}</p>
                <p className="font-mono text-lg font-bold text-brand-accent tabular-nums">
                  {formatMoney(leaderSector.revenue, currency)}
                </p>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {formatNumber(leaderSector.unitsSold)} u./kg · {leaderSector.salesCount} tickets
                </p>
              </div>
            ) : null}
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sectorBreakdown.slice(0, 7)} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                  <XAxis type="number" tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="categoryName" width={115} tick={{ fill: "var(--foreground)", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTooltip currency={currency} mode={sectorMetric === "units" ? "units" : "money"} />} />
                  <Bar dataKey={sectorMetric === "units" ? "unitsSold" : "revenue"} name={sectorMetric === "units" ? "Unidades/kg" : "Facturación"} fill="var(--brand-accent)" radius={[0, 8, 8, 0]} barSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="overflow-x-auto lg:col-span-7">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border text-left text-muted-foreground">
                  <th className="pb-2">Rubro</th>
                  <th className="pb-2 text-right">Tickets</th>
                  <th className="pb-2 text-right">Cant./kg</th>
                  <th className="pb-2 text-right">Facturación</th>
                  <th className="pb-2 text-right">Ganancia</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {sectorBreakdown.map((sec) => (
                  <tr key={sec.categoryName}>
                    <td className="py-2.5 font-medium">
                      <button
                        type="button"
                        onClick={() => setSectorFilter((prev) => (prev === sec.categoryName ? "all" : sec.categoryName))}
                        className="hover:text-brand-accent hover:underline cursor-pointer"
                      >
                        {sec.categoryName}
                      </button>
                    </td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-muted-foreground">{sec.salesCount}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-muted-foreground">{formatNumber(sec.unitsSold)}</td>
                    <td className="py-2.5 text-right font-mono font-semibold tabular-nums">{formatMoney(sec.revenue, currency)}</td>
                    <td className="py-2.5 text-right font-mono font-semibold text-brand-accent tabular-nums">{formatMoney(sec.profit, currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Card>

      {/* Top Products */}
      <Card>
        <CardHeader className="flex-wrap gap-2">
          <CardTitle className="flex items-center gap-2">
            <Package className="h-4 w-4 text-brand-accent" />
            Top productos más vendidos
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-border bg-background/60 p-1 text-xs">
              {[
                { id: "qty", label: "Cantidad" },
                { id: "revenue", label: "Facturación" },
                { id: "profit", label: "Ganancia" },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setProductSort(opt.id)}
                  className={cn("rounded-lg px-2.5 py-1 font-semibold cursor-pointer", productSort === opt.id ? "bg-brand-accent text-text-on-accent" : "text-muted-foreground")}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <select
              value={sectorFilter}
              onChange={(e) => setSectorFilter(e.target.value)}
              className="h-9 rounded-xl border border-border bg-background/70 px-3 text-xs text-foreground"
            >
              <option value="all">Todos los rubros</option>
              {sectorBreakdown.map((sec) => (
                <option key={sec.categoryName} value={sec.categoryName}>{sec.categoryName}</option>
              ))}
            </select>
          </div>
        </CardHeader>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="h-60 lg:col-span-5">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topProducts.slice(0, 7)} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                <XAxis type="number" tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" width={120} tick={{ fill: "var(--foreground)", fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => (v.length > 16 ? `${v.slice(0, 15)}…` : v)} />
                <Tooltip content={<ChartTooltip currency={currency} mode={activeBarKey === "qty" ? "units" : "money"} />} />
                <Bar dataKey={activeBarKey} name={activeBarKey === "qty" ? "Cantidad" : activeBarKey === "profit" ? "Ganancia" : "Facturación"} fill="var(--brand-accent)" radius={[0, 8, 8, 0]} barSize={16} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="overflow-x-auto lg:col-span-7">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border text-left text-muted-foreground">
                  <th className="pb-2">Producto</th>
                  <th className="pb-2 text-right">Cant.</th>
                  <th className="pb-2 text-right">Facturación</th>
                  <th className="pb-2 text-right">Ganancia</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {topProducts.slice(0, 15).map((p) => (
                  <tr key={p.productId}>
                    <td className="py-2 pr-3">
                      <p className="font-medium text-foreground">{p.name}</p>
                      <p className="text-[11px] text-muted-foreground">{p.categoryName}</p>
                    </td>
                    <td className="py-2 text-right font-mono tabular-nums text-muted-foreground">{formatNumber(p.qty)}</td>
                    <td className="py-2 text-right font-mono font-semibold tabular-nums">{formatMoney(p.revenue, currency)}</td>
                    <td className="py-2 text-right font-mono font-semibold text-brand-accent tabular-nums">{formatMoney(p.profit, currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Card>

      {zeroSalesProducts.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-amber-500" />
              Productos sin movimiento en el período
            </CardTitle>
          </CardHeader>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {zeroSalesProducts.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background/50 p-3 text-xs">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-foreground">{p.nombre}</p>
                  <p className="truncate text-[11px] text-muted-foreground">{p.categoria_nombre}</p>
                </div>
                <Badge tone="warning">Stock {p.stock}</Badge>
              </div>
            ))}
          </div>
        </Card>
      ) : null}
    </div>
  );
}
