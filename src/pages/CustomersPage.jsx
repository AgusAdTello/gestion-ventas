import React, { useCallback, useEffect, useState } from "react";
import { DollarSign, History, Pencil, Plus, Users } from "lucide-react";
import { Badge, Button, Card, Input, Modal } from "../components/ui/Primitives";
import { useThemeAppearance } from "../components/theme/ThemeAppearanceProvider";
import {
  addCustomerPayment,
  listCustomerMovements,
  listCustomers,
  saveCustomer,
} from "../lib/posDb";
import { formatDateTime, formatMoney } from "../lib/format";

const EMPTY_CUST = { id: null, nombre: "", telefono: "", email: "", documento: "", limite_credito: "0", notas: "" };

export default function CustomersPage({ user }) {
  const { storeInfo } = useThemeAppearance();
  const currency = storeInfo.moneda || "ARS";
  const isAdmin = user?.rol === "CREADOR" || user?.rol === "ADMINISTRADOR";

  const [customers, setCustomers] = useState([]);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_CUST);
  const [payTarget, setPayTarget] = useState(null);
  const [payMonto, setPayMonto] = useState("");
  const [payDetail, setPayDetail] = useState("");
  const [historyTarget, setHistoryTarget] = useState(null);
  const [movements, setMovements] = useState([]);
  const [toast, setToast] = useState("");

  const loadAll = useCallback(async () => {
    setCustomers(await listCustomers());
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleSave(e) {
    e.preventDefault();
    await saveCustomer(form);
    setFormOpen(false);
    setForm(EMPTY_CUST);
    setToast("Cliente guardado.");
    await loadAll();
  }

  async function handlePay(e) {
    e.preventDefault();
    if (!payTarget) return;
    await addCustomerPayment(payTarget.id, Number(payMonto || 0), payDetail, user);
    setPayTarget(null);
    setPayMonto("");
    setPayDetail("");
    setToast("Pago registrado en cuenta corriente.");
    await loadAll();
  }

  async function openHistory(c) {
    setHistoryTarget(c);
    setMovements(await listCustomerMovements(c.id));
  }

  const totalDebt = customers.reduce((s, c) => s + Number(c.saldo_actual || 0), 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Clientes y Cuenta Corriente</h1>
          <p className="text-xs text-muted-foreground">
            Controlá límites de fiado, saldos pendientes y pagos parciales.
          </p>
        </div>
        <Button size="sm" onClick={() => { setForm(EMPTY_CUST); setFormOpen(true); }}>
          <Plus className="h-3.5 w-3.5" />
          Nuevo cliente
        </Button>
      </div>

      {toast ? (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/12 px-4 py-2 text-xs font-semibold text-emerald-600 dark:text-emerald-300">
          {toast}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Clientes activos</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums">{customers.length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Total por cobrar (Fiado)</p>
          <p className="mt-1 font-mono text-2xl font-bold text-amber-500 tabular-nums">
            {formatMoney(totalDebt, currency)}
          </p>
        </Card>
      </div>

      <Card>
        {customers.length === 0 ? (
          <div className="py-10 text-center text-xs text-muted-foreground">
            <Users className="mx-auto mb-2 h-7 w-7 opacity-50" />
            Sin clientes cargados todavía.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-2.5 pr-3">Cliente</th>
                  <th className="py-2.5 px-3">Teléfono</th>
                  <th className="py-2.5 px-3 text-right">Límite</th>
                  <th className="py-2.5 px-3 text-right">Saldo actual</th>
                  <th className="py-2.5 pl-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {customers.map((c) => (
                  <tr key={c.id}>
                    <td className="py-3 pr-3">
                      <p className="font-semibold text-foreground">{c.nombre}</p>
                      {c.documento ? <p className="font-mono text-[11px] text-muted-foreground">{c.documento}</p> : null}
                    </td>
                    <td className="py-3 px-3 font-mono text-muted-foreground">{c.telefono || "—"}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-muted-foreground">
                      {formatMoney(c.limite_credito, currency)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      <Badge tone={Number(c.saldo_actual) > 0 ? "warning" : "success"}>
                        {formatMoney(c.saldo_actual, currency)}
                      </Badge>
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {Number(c.saldo_actual) > 0 ? (
                          <Button size="sm" variant="secondary" onClick={() => { setPayTarget(c); setPayMonto(String(c.saldo_actual)); }}>
                            <DollarSign className="h-3.5 w-3.5" />
                            Cobrar
                          </Button>
                        ) : null}
                        <Button size="sm" variant="outline" onClick={() => openHistory(c)}>
                          <History className="h-3.5 w-3.5" />
                        </Button>
                        {isAdmin ? (
                          <Button size="sm" variant="ghost" onClick={() => { setForm({ id: c.id, nombre: c.nombre, telefono: c.telefono || "", email: c.email || "", documento: c.documento || "", limite_credito: String(c.limite_credito || 0), notas: c.notas || "" }); setFormOpen(true); }}>
                            <Pencil className="h-3.5 w-3.5" />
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

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={form.id ? "Editar cliente" : "Nuevo cliente"}>
        <form onSubmit={handleSave} className="space-y-3.5">
          <Input label="Nombre / Razón social *" value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} required />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Teléfono / WhatsApp" value={form.telefono} onChange={(e) => setForm({ ...form, telefono: e.target.value })} className="font-mono" />
            <Input label="CUIT / DNI" value={form.documento} onChange={(e) => setForm({ ...form, documento: e.target.value })} className="font-mono" />
          </div>
          <Input label={`Límite de crédito (${currency})`} type="number" min="0" step="0.01" value={form.limite_credito} onChange={(e) => setForm({ ...form, limite_credito: e.target.value })} className="font-mono" />
          <Input label="Notas" value={form.notas} onChange={(e) => setForm({ ...form, notas: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancelar</Button>
            <Button type="submit">Guardar</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(payTarget)} onClose={() => setPayTarget(null)} title={`Registrar pago · ${payTarget?.nombre || ""}`} subtitle={`Saldo actual: ${formatMoney(payTarget?.saldo_actual || 0, currency)}`}>
        <form onSubmit={handlePay} className="space-y-4">
          <Input label={`Monto recibido (${currency}) *`} type="number" step="0.01" min="0.01" value={payMonto} onChange={(e) => setPayMonto(e.target.value)} required />
          <Input label="Detalle" value={payDetail} onChange={(e) => setPayDetail(e.target.value)} placeholder="Ej: Abono en efectivo / transferencia" />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setPayTarget(null)}>Cancelar</Button>
            <Button type="submit">Registrar abono</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(historyTarget)} onClose={() => setHistoryTarget(null)} title={`Movimientos · ${historyTarget?.nombre || ""}`}>
        {movements.length === 0 ? (
          <p className="py-6 text-center text-xs text-muted-foreground">Sin movimientos registrados.</p>
        ) : (
          <div className="space-y-2">
            {movements.map((m) => (
              <div key={m.id} className="flex items-center justify-between rounded-xl border border-border bg-background/50 p-3 text-xs">
                <div>
                  <p className="font-semibold capitalize">{m.tipo}</p>
                  <p className="text-[11px] text-muted-foreground">{formatDateTime(m.fecha)} · {m.detalle}</p>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <p className={m.monto >= 0 ? "font-bold text-amber-500" : "font-bold text-emerald-500"}>
                    {m.monto >= 0 ? "+" : ""}{formatMoney(m.monto, currency)}
                  </p>
                  <p className="text-[10px] text-muted-foreground">Saldo: {formatMoney(m.saldo_despues, currency)}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
