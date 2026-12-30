import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  DollarSign,
  MessageCircle,
  Package,
  Receipt,
  ShoppingCart,
  TrendingUp,
  Truck,
  Wallet,
} from "lucide-react";
import { Badge, Button, Card, CardHeader, CardTitle } from "../components/ui/Primitives";
import { useThemeAppearance } from "../components/theme/ThemeAppearanceProvider";
import {
  getOpenShift,
  listProducts,
  listReceipts,
  listSalesForAnalytics,
  listSuppliers,
} from "../lib/posDb";
import { formatMoney, formatNumber } from "../lib/format";

export default function DashboardPage({ user }) {
  const { storeInfo } = useThemeAppearance();
  const isAdmin = user?.rol === "CREADOR" || user?.rol === "ADMINISTRADOR";
  const currency = storeInfo.moneda || "ARS";

  const [products, setProducts] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [sales, setSales] = useState([]);
  const [receipts, setReceipts] = useState([]);
  const [shift, setShift] = useState(null);

  useEffect(() => {
    Promise.all([
      listProducts(),
      listSuppliers(),
      listSalesForAnalytics(),
      listReceipts(),
      getOpenShift(),
    ]).then(([p, s, sl, r, sh]) => {
      setProducts(p);
      setSuppliers(s);
      setSales(sl);
      setReceipts(r);
      setShift(sh);
    });
  }, []);

  const stats = useMemo(() => {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const startOfMonth = new Date(startOfDay.getFullYear(), startOfDay.getMonth(), 1);

    let todayRevenue = 0;
    let monthRevenue = 0;
    let monthProfit = 0;
    for (const s of sales) {
      const dt = new Date(s.fecha);
      const total = Number(s.total || 0);
      const cost = Number(s.costo_total || 0);
      if (dt >= startOfDay) todayRevenue += total;
      if (dt >= startOfMonth) {
        monthRevenue += total;
        monthProfit += total - cost;
      }
    }
    const todayTickets = receipts.filter(
      (r) => r.estado === "completed" && new Date(r.fecha) >= startOfDay
    ).length;

    const lowStock = products.filter((p) => Number(p.stock) <= Number(p.stock_minimo ?? 4));
    const supMap = new Map(suppliers.map((sup) => [Number(sup.id), sup]));
    const lowBySupplier = new Map();
    for (const p of lowStock) {
      const key = p.proveedor_id ? Number(p.proveedor_id) : 0;
      const prev = lowBySupplier.get(key) || {
        supplier: key ? supMap.get(key) : null,
        count: 0,
      };
      prev.count += 1;
      lowBySupplier.set(key, prev);
    }

    return {
      todayRevenue,
      todayTickets,
      monthRevenue,
      monthProfit,
      lowStockCount: lowStock.length,
      lowBySupplier: Array.from(lowBySupplier.values()).sort((a, b) => b.count - a.count),
    };
  }, [sales, receipts, products, suppliers]);

  return (
    <div className="space-y-5">
      {/* Hero Header */}
      <section className="glass-surface flex flex-col justify-between gap-4 rounded-[24px] p-5 sm:flex-row sm:items-center sm:p-6">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="accent">Panel principal</Badge>
            <Badge tone={shift ? "success" : "warning"}>
              {shift ? "Turno de caja abierto" : "Caja cerrada"}
            </Badge>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Hola, {user?.nombre_completo || user?.username}
          </h1>
          <p className="text-xs text-muted-foreground">
            Resumen operativo local de <strong className="text-foreground">{storeInfo.nombre_comercio}</strong> · Funciona 100% sin internet.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link to="/pos">
            <Button size="lg">
              <ShoppingCart className="h-4 w-4" />
              Ir a Mostrador (POS)
            </Button>
          </Link>
          <Link to="/caja">
            <Button variant="secondary" size="lg">
              <Wallet className="h-4 w-4" />
              {shift ? "Ver caja" : "Abrir caja"}
            </Button>
          </Link>
        </div>
      </section>

      {/* KPI Grid */}
      <section className={`grid grid-cols-1 gap-4 sm:grid-cols-2 ${isAdmin ? "xl:grid-cols-4" : "xl:grid-cols-3"}`}>
        <Card>
          <CardHeader>
            <CardTitle>Ventas de hoy</CardTitle>
            <DollarSign className="h-4 w-4 text-brand-accent" />
          </CardHeader>
          <p className="font-mono text-2xl font-bold text-foreground tabular-nums">
            {formatMoney(stats.todayRevenue, currency)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            {stats.todayTickets} comprobantes emitidos hoy
          </p>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Facturación del mes</CardTitle>
            <Receipt className="h-4 w-4 text-brand-accent" />
          </CardHeader>
          <p className="font-mono text-2xl font-bold text-foreground tabular-nums">
            {formatMoney(stats.monthRevenue, currency)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Acumulado mes en curso
          </p>
        </Card>

        {isAdmin ? (
          <Card>
            <CardHeader>
              <CardTitle>Ganancia estimada (mes)</CardTitle>
              <TrendingUp className="h-4 w-4 text-brand-accent" />
            </CardHeader>
            <p className="font-mono text-2xl font-bold text-brand-accent tabular-nums">
              {formatMoney(stats.monthProfit, currency)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Según costo cargado en cada artículo
            </p>
          </Card>
        ) : null}

        <Card>
          <CardHeader>
            <CardTitle>Stock bajo / reposición</CardTitle>
            <AlertTriangle className={`h-4 w-4 ${stats.lowStockCount > 0 ? "text-amber-500" : "text-emerald-500"}`} />
          </CardHeader>
          <p className={`font-mono text-2xl font-bold tabular-nums ${stats.lowStockCount > 0 ? "text-amber-500" : "text-foreground"}`}>
            {formatNumber(stats.lowStockCount)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            de {products.length} productos activos
          </p>
        </Card>
      </section>

      {/* Reorder alerts by supplier + quick actions */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <div>
              <CardTitle>Alertas de reposición por proveedor</CardTitle>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Armá un pedido en un clic y abrilo directo en el WhatsApp del corredor.
              </p>
            </div>
            <Truck className="h-4 w-4 text-brand-accent" />
          </CardHeader>

          {stats.lowBySupplier.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted-foreground">
              Excelente: no hay productos por debajo del stock mínimo.
            </p>
          ) : (
            <div className="space-y-2.5">
              {stats.lowBySupplier.map((entry, idx) => (
                <div
                  key={entry.supplier?.id ?? `none-${idx}`}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-background/50 p-3.5"
                >
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      {entry.supplier ? entry.supplier.nombre : "Sin proveedor asignado"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {entry.count} {entry.count === 1 ? "producto en faltante" : "productos en faltante"}
                      {entry.supplier?.contacto ? ` · ${entry.supplier.contacto}` : ""}
                    </p>
                  </div>
                  {isAdmin ? (
                    <Link
                      to={
                        entry.supplier
                          ? `/proveedores?tab=pedido&supplier=${entry.supplier.id}`
                          : "/inventario"
                      }
                    >
                      <Button size="sm" variant={entry.supplier ? "whatsapp" : "outline"}>
                        {entry.supplier ? (
                          <>
                            <MessageCircle className="h-3.5 w-3.5" />
                            Pedir por WhatsApp
                          </>
                        ) : (
                          "Asignar proveedor"
                        )}
                      </Button>
                    </Link>
                  ) : (
                    <Badge tone="warning">{entry.count} bajos</Badge>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Accesos directos</CardTitle>
          </CardHeader>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {[
              { to: "/pos", label: "Punto de Venta", desc: "Cobro y ticket (F9)", icon: ShoppingCart },
              { to: "/inventario", label: "Inventario", desc: "Stock, códigos y precios", icon: Package },
              ...(isAdmin
                ? [
                    { to: "/proveedores", label: "Pedidos WA", desc: "Corredores y compras", icon: MessageCircle },
                    { to: "/estadisticas", label: "Rubros y Top", desc: "Ventas y Excel", icon: BarChart3 },
                  ]
                : []),
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className="group flex flex-col justify-between rounded-2xl border border-border bg-background/50 p-4 transition-colors hover:border-brand-accent/60"
                >
                  <div className="flex items-center justify-between">
                    <Icon className="h-4.5 w-4.5 text-brand-accent" />
                    <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground group-hover:text-brand-accent" />
                  </div>
                  <div className="mt-4">
                    <p className="text-sm font-bold text-foreground">{item.label}</p>
                    <p className="text-[11px] text-muted-foreground">{item.desc}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        </Card>
      </section>
    </div>
  );
}
