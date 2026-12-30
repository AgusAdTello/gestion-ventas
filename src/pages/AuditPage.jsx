import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ShieldAlert, Trash2 } from "lucide-react";
import { Badge, Card } from "../components/ui/Primitives";
import { deleteAuditLog, listAuditLogs } from "../lib/posDb";
import { formatDateTime } from "../lib/format";

export default function AuditPage({ user }) {
  const [logs, setLogs] = useState([]);
  const [typeFilter, setTypeFilter] = useState("ALL");

  const loadAll = useCallback(async () => {
    setLogs(await listAuditLogs());
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const filtered = useMemo(() => {
    if (typeFilter === "ALL") return logs;
    return logs.filter((l) => l.tipo === typeFilter);
  }, [logs, typeFilter]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-accent-soft text-brand-accent">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Auditoría</h1>
            <p className="text-xs text-muted-foreground">Registro de ventas, anulaciones, ingresos y cambios de precio.</p>
          </div>
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="h-10 rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-foreground"
        >
          <option value="ALL">Todos los tipos</option>
          <option value="VENTA">VENTA</option>
          <option value="ANULACION">ANULACION</option>
          <option value="INGRESO">INGRESO</option>
          <option value="COMPRA">COMPRA</option>
          <option value="AJUSTE">AJUSTE</option>
          <option value="PRECIOS">PRECIOS</option>
          <option value="BORRADO">BORRADO</option>
        </select>
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th className="py-2.5 pr-3">Fecha</th>
                <th className="py-2.5 px-3">Usuario</th>
                <th className="py-2.5 px-3">Tipo</th>
                <th className="py-2.5 px-3">Producto</th>
                <th className="py-2.5 px-3 text-right">Cant.</th>
                <th className="py-2.5 px-3">Detalle</th>
                {user?.rol === "CREADOR" ? <th className="py-2.5 pl-3 text-right">Borrar</th> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {filtered.map((m) => (
                <tr key={m.id}>
                  <td className="py-2.5 pr-3 font-mono text-[11px] text-muted-foreground whitespace-nowrap">
                    {formatDateTime(m.fecha)}
                  </td>
                  <td className="py-2.5 px-3 font-semibold">{m.usuario}</td>
                  <td className="py-2.5 px-3">
                    <Badge
                      tone={
                        m.tipo === "INGRESO" || m.tipo === "COMPRA"
                          ? "success"
                          : m.tipo === "BORRADO" || m.tipo === "ANULACION"
                            ? "danger"
                            : "neutral"
                      }
                    >
                      {m.tipo}
                    </Badge>
                  </td>
                  <td className="py-2.5 px-3">{m.producto}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">{m.cantidad}</td>
                  <td className="py-2.5 px-3 text-muted-foreground">{m.detalle}</td>
                  {user?.rol === "CREADOR" ? (
                    <td className="py-2.5 pl-3 text-right">
                      <button
                        type="button"
                        onClick={async () => {
                          if (!window.confirm("¿Eliminar registro?")) return;
                          await deleteAuditLog(m.id);
                          loadAll();
                        }}
                        className="text-muted-foreground hover:text-danger cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
