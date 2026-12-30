import React, { useCallback, useEffect, useState } from "react";
import { ArrowDownRight, ArrowUpRight, Lock, Unlock, Wallet } from "lucide-react";
import { Badge, Button, Card, CardHeader, CardTitle, Input, Modal } from "../components/ui/Primitives";
import { useThemeAppearance } from "../components/theme/ThemeAppearanceProvider";
import {
  addCashMovement,
  closeCashShift,
  computeShiftCashSummary,
  getOpenShift,
  listCashMovements,
  listCashShifts,
  openCashShift,
} from "../lib/posDb";
import { formatDateTime, formatMoney } from "../lib/format";

export default function CashPage({ user, onDataChanged }) {
  const { storeInfo } = useThemeAppearance();
  const currency = storeInfo.moneda || "ARS";
  const isAdmin = user?.rol === "CREADOR" || user?.rol === "ADMINISTRADOR";

  const [openShift, setOpenShift] = useState(null);
  const [shifts, setShifts] = useState([]);
  const [movements, setMovements] = useState([]);
  const [summary, setSummary] = useState({ fondoInicial: 0, ventasEfectivo: 0, ingresos: 0, gastos: 0, retiros: 0, teorico: 0 });

  const [fondoStr, setFondoStr] = useState("0");
  const [movOpen, setMovOpen] = useState(false);
  const [movTipo, setMovTipo] = useState("gasto");
  const [movMonto, setMovMonto] = useState("");
  const [movMotivo, setMovMotivo] = useState("");

  const [closeOpen, setCloseOpen] = useState(false);
  const [declared, setDeclared] = useState("");
  const [closeNotes, setCloseNotes] = useState("");
  const [toast, setToast] = useState("");

  const loadAll = useCallback(async () => {
    const [active, all] = await Promise.all([getOpenShift(), listCashShifts()]);
    setOpenShift(active);
    setShifts(all);
    if (active) {
      const [m, sum] = await Promise.all([
        listCashMovements(active.id),
        computeShiftCashSummary(active.id),
      ]);
      setMovements(m);
      setSummary(sum);
    } else {
      setMovements([]);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleOpen(e) {
    e.preventDefault();
    await openCashShift(Number(fondoStr || 0), user);
    setFondoStr("0");
    setToast("Turno de caja abierto.");
    await loadAll();
    onDataChanged?.();
  }

  async function handleAddMov(e) {
    e.preventDefault();
    if (!openShift) return;
    await addCashMovement(openShift.id, movTipo, Number(movMonto || 0), movMotivo, user);
    setMovOpen(false);
    setMovMonto("");
    setMovMotivo("");
    setToast("Movimiento registrado.");
    await loadAll();
  }

  async function handleClose(e) {
    e.preventDefault();
    if (!openShift) return;
    const res = await closeCashShift(openShift.id, Number(declared || 0), closeNotes, user);
    setCloseOpen(false);
    setDeclared("");
    setCloseNotes("");
    setToast(
      isAdmin
        ? `Caja cerrada. Diferencia: ${formatMoney(res.diferencia, currency)}.`
        : "Caja cerrada con arqueo ciego registrado."
    );
    await loadAll();
    onDataChanged?.();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Caja y Turnos</h1>
          <p className="text-xs text-muted-foreground">
            Apertura con fondo inicial, gastos/retiros y cierre con arqueo ciego para empleados.
          </p>
        </div>
        {openShift ? (
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => setMovOpen(true)}>
              Registrar gasto / ingreso
            </Button>
            <Button size="sm" variant="danger" onClick={() => setCloseOpen(true)}>
              <Lock className="h-3.5 w-3.5" />
              Cerrar turno
            </Button>
          </div>
        ) : null}
      </div>

      {toast ? (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/12 px-4 py-2 text-xs font-semibold text-emerald-600 dark:text-emerald-300">
          {toast}
        </div>
      ) : null}

      {!openShift ? (
        <Card className="max-w-lg space-y-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-accent-soft text-brand-accent">
              <Unlock className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-foreground">Abrir nuevo turno de caja</h2>
              <p className="text-xs text-muted-foreground">Ingresá el efectivo inicial (cambio) en el cajón.</p>
            </div>
          </div>
          <form onSubmit={handleOpen} className="space-y-3">
            <Input
              label={`Fondo inicial (${currency})`}
              type="number"
              min="0"
              step="0.01"
              value={fondoStr}
              onChange={(e) => setFondoStr(e.target.value)}
              className="font-mono"
            />
            <Button type="submit" className="w-full">Abrir caja ahora</Button>
          </form>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="grid grid-cols-2 gap-3 lg:col-span-7">
            <Card className="p-4">
              <p className="text-xs text-muted-foreground">Fondo inicial</p>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums">{formatMoney(summary.fondoInicial, currency)}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-muted-foreground">Ventas efectivo</p>
              <p className="mt-1 font-mono text-xl font-bold text-emerald-500 tabular-nums">
                {isAdmin ? formatMoney(summary.ventasEfectivo, currency) : "Oculto (arqueo ciego)"}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-muted-foreground">Gastos / Retiros</p>
              <p className="mt-1 font-mono text-xl font-bold text-danger tabular-nums">
                -{formatMoney(summary.gastos + summary.retiros, currency)}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-muted-foreground">Saldo teórico cajón</p>
              <p className="mt-1 font-mono text-xl font-bold text-brand-accent tabular-nums">
                {isAdmin ? formatMoney(summary.teorico, currency) : "Se revela al cerrar"}
              </p>
            </Card>
          </div>

          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Movimientos del turno #{openShift.id}</CardTitle>
              <Wallet className="h-4 w-4 text-brand-accent" />
            </CardHeader>
            {movements.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">Sin movimientos manuales.</p>
            ) : (
              <div className="space-y-2">
                {movements.map((m) => (
                  <div key={m.id} className="flex items-center justify-between rounded-xl border border-border bg-background/50 p-2.5 text-xs">
                    <div className="flex items-center gap-2">
                      {m.tipo === "ingreso" ? (
                        <ArrowUpRight className="h-4 w-4 text-emerald-500" />
                      ) : (
                        <ArrowDownRight className="h-4 w-4 text-danger" />
                      )}
                      <div>
                        <p className="font-semibold capitalize text-foreground">{m.tipo}</p>
                        <p className="text-[11px] text-muted-foreground">{m.motivo || "—"}</p>
                      </div>
                    </div>
                    <span className="font-mono font-bold tabular-nums">
                      {m.tipo === "ingreso" ? "+" : "-"}
                      {formatMoney(m.monto, currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Historial de turnos</CardTitle>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th className="py-2 pr-3">Turno</th>
                <th className="py-2 px-3">Apertura</th>
                <th className="py-2 px-3">Estado</th>
                <th className="py-2 px-3 text-right">Fondo</th>
                <th className="py-2 px-3 text-right">Declarado</th>
                {isAdmin ? <th className="py-2 pl-3 text-right">Diferencia</th> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {shifts.map((s) => (
                <tr key={s.id}>
                  <td className="py-2.5 pr-3 font-mono font-semibold">#{s.id}</td>
                  <td className="py-2.5 px-3">{formatDateTime(s.abierto_en)} · {s.abierto_por}</td>
                  <td className="py-2.5 px-3">
                    <Badge tone={s.estado === "abierto" ? "success" : "neutral"}>
                      {s.estado}
                    </Badge>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">{formatMoney(s.fondo_inicial, currency)}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                    {s.efectivo_declarado !== null && s.efectivo_declarado !== undefined
                      ? formatMoney(s.efectivo_declarado, currency)
                      : "—"}
                  </td>
                  {isAdmin ? (
                    <td className="py-2.5 pl-3 text-right font-mono font-bold tabular-nums">
                      {s.diferencia !== null && s.diferencia !== undefined
                        ? formatMoney(s.diferencia, currency)
                        : "—"}
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={movOpen} onClose={() => setMovOpen(false)} title="Movimiento manual de caja">
        <form onSubmit={handleAddMov} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold">Tipo</label>
            <select value={movTipo} onChange={(e) => setMovTipo(e.target.value)} className="h-10 w-full rounded-xl border border-border bg-background/70 px-3 text-sm">
              <option value="gasto">Gasto de mostrador</option>
              <option value="retiro">Retiro a caja fuerte</option>
              <option value="ingreso">Ingreso de efectivo</option>
            </select>
          </div>
          <Input label={`Monto (${currency}) *`} type="number" step="0.01" min="0.01" value={movMonto} onChange={(e) => setMovMonto(e.target.value)} required />
          <Input label="Detalle / Motivo" value={movMotivo} onChange={(e) => setMovMotivo(e.target.value)} placeholder="Ej: Bolsas, hielo, pago cadete" />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setMovOpen(false)}>Cancelar</Button>
            <Button type="submit">Guardar</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={closeOpen}
        onClose={() => setCloseOpen(false)}
        title="Cerrar turno de caja"
        subtitle={
          isAdmin
            ? `Saldo teórico esperado: ${formatMoney(summary.teorico, currency)}`
            : "Arqueo ciego: declarará el efectivo contado sin ver el saldo del sistema."
        }
      >
        <form onSubmit={handleClose} className="space-y-4">
          <Input label={`Efectivo contado (${currency}) *`} type="number" step="0.01" min="0" value={declared} onChange={(e) => setDeclared(e.target.value)} required />
          <Input label="Observaciones" value={closeNotes} onChange={(e) => setCloseNotes(e.target.value)} placeholder="Opcional" />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCloseOpen(false)}>Cancelar</Button>
            <Button type="submit" variant="danger">Confirmar cierre</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
